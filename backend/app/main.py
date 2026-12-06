"""FastAPI transport for Digital Kavach AI's existing safety services."""
import json
import mimetypes
import logging
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import Depends, FastAPI, Path as ApiPath, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, JSONResponse
from pydantic import ValidationError
from starlette.exceptions import HTTPException
from starlette.middleware.cors import CORSMiddleware
from starlette.routing import Match
from starlette.requests import ClientDisconnect
from starlette.concurrency import run_in_threadpool

from . import config, schemas
from .database import Database
from .security import RateLimiter, SECURITY_HEADERS, safe_static_path
from .services import content, hybrid, identity, image_forensics, profile_rules, reports

LOG = logging.getLogger("kavach")
mimetypes.add_type("text/javascript", ".js")
MAX_JSON_BYTES = 64 * 1024
IMAGE_TYPES = ("image/jpeg", "image/png", "application/octet-stream")
PAGES = {"", "identity", "accounts", "profile", "image", "scam", "report", "safety", "how", "future"}


class ApiError(Exception):
    def __init__(self, status, message, fields=None, headers=None):
        super().__init__(message)
        self.status, self.fields, self.headers = status, fields or {}, headers


def error_response(status, message, fields=None, headers=None):
    return JSONResponse({"error": {"status": status, "message": message, "fields": fields or {}}},
                        status_code=status, headers=headers)


def content_type(request):
    return request.headers.get("content-type", "").split(";", 1)[0].strip().lower()


async def read_body(request, limit):
    length = request.headers.get("content-length")
    if length is not None:
        try:
            size = int(length)
        except ValueError:
            raise ApiError(400, "Invalid Content-Length.") from None
        if size < 0:
            raise ApiError(400, "Invalid Content-Length.")
        if size > limit:
            raise ApiError(413, "Request body is too large.")
    body = bytearray()
    try:
        async for chunk in request.stream():
            if len(body) + len(chunk) > limit:
                raise ApiError(413, "Request body is too large.")
            body.extend(chunk)
    except ClientDisconnect:
        raise ApiError(400, "The connection ended before the request was received.") from None
    return bytes(body)


def json_input(schema):
    async def parse(request: Request):
        if content_type(request) != "application/json":
            raise ApiError(415, "Send the request as application/json.")
        raw = await read_body(request, MAX_JSON_BYTES)
        try:
            data = json.loads(raw.decode("utf-8") or "{}")
        except (ValueError, RecursionError):
            raise ApiError(400, "The request body is not valid JSON.") from None
        if not isinstance(data, dict):
            raise ApiError(400, "The JSON body must be an object.")
        try:
            return schema.model_validate(data).model_dump()
        except ValidationError as exc:
            fields = {str(e["loc"][0]): "Enter a value of the expected type."
                      for e in exc.errors(include_input=False)}
            raise identity.ValidationError(fields) from None

    # Record the request schema in OpenAPI while keeping bounded streaming and legacy errors.
    return Depends(parse), {"requestBody": {"required": True, "content": {
        "application/json": {"schema": schema.model_json_schema()}
    }}}


def stats(db):
    with db.tx(write=False) as conn:
        counts = dict(conn.execute("SELECT feature, count FROM usage_counters").fetchall())
        totals = conn.execute(
            "SELECT (SELECT COUNT(*) FROM demo_identities), "
            "(SELECT COUNT(*) FROM linked_accounts), (SELECT COUNT(*) FROM impersonation_reports)"
        ).fetchone()
    return {
        "source": "Counts from this prototype's local database only.",
        "demo_identities": totals[0], "linked_accounts": totals[1], "reports_saved": totals[2],
        "checks_run": {"scam_messages": counts.get("scam_check", 0),
                       "profiles": counts.get("profile_check", 0), "images": counts.get("image_check", 0)},
        "ml_models_loaded": int(hybrid.model_loaded()),
    }


def create_app(*, db_path=None, rate_limit=None, frontend_dir=None, cors_origins=None):
    @asynccontextmanager
    async def lifespan(app):
        app.state.db = Database(config.DB_PATH if db_path is None else db_path)
        hybrid.load_model(config.MODEL_PATH)
        if config.SECRET_KEY_IS_EPHEMERAL:
            LOG.info("Using a temporary HMAC server key. Set DKA_SECRET_KEY for stable new tokens across restarts.")
        try:
            yield
        finally:
            app.state.db.close()

    app = FastAPI(title="Digital Kavach AI Demo", version="2.0", lifespan=lifespan,
                  openapi_url="/api/openapi.json", docs_url=None, redoc_url=None, redirect_slashes=False)
    root = Path(frontend_dir or config.FRONTEND_DIR)
    limit = config.RATE_LIMIT_PER_MIN if rate_limit is None else rate_limit
    general = RateLimiter(limit)
    image_requests = RateLimiter(max(5, limit // 4) if limit > 0 else 0)
    app.add_middleware(
        CORSMiddleware, allow_origins=config.CORS_ORIGINS if cors_origins is None else cors_origins,
        allow_methods=["GET", "HEAD", "POST", "PATCH", "DELETE"], allow_headers=["Content-Type"],
        expose_headers=["Retry-After"],
    )

    @app.middleware("http")
    async def protect(request, call_next):
        path = request.url.path
        try:
            if path.startswith("/api/") and request.method != "OPTIONS":
                limiter = image_requests if path.startswith("/api/image/") else general
                allowed, retry = limiter.allow(request.client.host if request.client else "unknown")
                if not allowed:
                    raise ApiError(429, "Too many requests. Try again in a moment.", headers={"Retry-After": str(retry)})
            response = await call_next(request)
        except ApiError as exc:
            response = error_response(exc.status, str(exc), exc.fields, exc.headers)
        except Exception:
            LOG.error("Unexpected application error")
            response = error_response(500, "Something went wrong on the server. Please try again.")
        for name, value in SECURITY_HEADERS.items():
            response.headers[name] = value
        route = request.scope.get("route")
        if path.startswith("/api/"):
            LOG.info("%s %s -> %s", request.method, getattr(route, "path", "/api/(unmatched)"), response.status_code)
        return response

    @app.exception_handler(ApiError)
    async def api_error(_request, exc):
        return error_response(exc.status, str(exc), exc.fields, exc.headers)

    @app.exception_handler(identity.ValidationError)
    async def invalid_fields(_request, exc):
        return error_response(422, "Some fields need attention.", exc.errors)

    @app.exception_handler(RequestValidationError)
    async def invalid_request(_request, exc):
        fields = {str(e["loc"][-1]): "Enter a value in the expected format." for e in exc.errors()}
        return error_response(422, "Some fields need attention.", fields)

    @app.exception_handler(identity.NotFound)
    async def missing(_request, exc):
        return error_response(404, str(exc))

    @app.exception_handler(identity.Conflict)
    async def duplicate(_request, exc):
        return error_response(409, str(exc))

    @app.exception_handler(HTTPException)
    async def http_error(request, exc):
        if exc.status_code == 405 and request.url.path.startswith("/api/"):
            return api_route_error(request)
        return error_response(exc.status_code, str(exc.detail), headers=exc.headers)

    def db(request: Request):
        return request.app.state.db

    storage = Depends(db)

    @app.get("/api/health")
    def health():
        return {"status": "ok", "service": "digital-kavach-ai-demo", "ml_model_loaded": hybrid.model_loaded()}

    @app.get("/api/dashboard/stats")
    def dashboard(database=storage):
        return stats(database)

    @app.get("/api/meta")
    def meta():
        return {"categories": identity.CATEGORIES, "platforms": identity.PLATFORMS,
                "report_platforms": reports.PLATFORMS, "report_types": reports.REPORT_TYPES,
                "report_statuses": reports.STATUSES, "account_statuses": identity.ACCOUNT_STATUSES}

    @app.get("/api/samples")
    def samples():
        return content.SAMPLES

    @app.get("/api/recommendations")
    def recommendations():
        return content.RECOMMENDATIONS

    scam_body, scam_docs = json_input(schemas.ScamInput)

    @app.post("/api/scam/check", openapi_extra=scam_docs)
    def scam_check(data=scam_body, database=storage):
        message = data["message"]
        if not message.strip():
            raise identity.ValidationError({"message": "Paste the message you want to check."})
        if len(message) > 5000:
            raise identity.ValidationError({"message": "Keep the message to 5,000 characters or fewer."})
        result = hybrid.analyse(message.strip())
        database.bump("scam_check")
        return result

    profile_body, profile_docs = json_input(schemas.ProfileInput)

    @app.post("/api/profile/check", openapi_extra=profile_docs)
    def profile_check(data=profile_body, database=storage):
        clean, errors = profile_rules.validate(data)
        if errors:
            raise identity.ValidationError(errors)
        result = profile_rules.analyse(clean)
        database.bump("profile_check")
        return result

    @app.get("/api/image/sample", response_class=Response, responses={200: {"content": {"image/jpeg": {}}}})
    def image_sample():
        return Response(image_forensics.make_sample_image(), media_type="image/jpeg")

    def analyse_image(raw, database):
        try:
            result = image_forensics.analyse(raw, config.MAX_IMAGE_BYTES)
        except image_forensics.ImageError as exc:
            raise ApiError(422, str(exc), {"image": str(exc)}) from None
        database.bump("image_check")
        return result

    @app.post("/api/image/analyse-sample")
    async def analyse_sample(request: Request, database=storage):
        await read_body(request, 1024)
        return await run_in_threadpool(lambda: analyse_image(image_forensics.make_sample_image(), database))

    @app.post("/api/image/analyse", openapi_extra={"requestBody": {"required": True, "content": {
        kind: {"schema": {"type": "string", "format": "binary"}} for kind in IMAGE_TYPES
    }}})
    async def image_check(request: Request, database=storage):
        if content_type(request) not in IMAGE_TYPES:
            raise ApiError(415, "Send the image bytes as image/jpeg or image/png.")
        raw = await read_body(request, config.MAX_IMAGE_BYTES)
        return await run_in_threadpool(analyse_image, raw, database)

    identity_body, identity_docs = json_input(schemas.IdentityInput)

    @app.post("/api/identity/start", status_code=201, openapi_extra=identity_docs)
    def identity_start(data=identity_body, database=storage):
        return identity.start_identity(database, data)

    @app.get("/api/identity/{iid}")
    def get_identity(iid: str, database=storage):
        return identity.get_identity(database, iid)

    @app.get("/api/identity/{iid}/accounts")
    def list_accounts(iid: str, database=storage):
        return {"accounts": identity.list_accounts(database, iid)}

    account_body, account_docs = json_input(schemas.AccountInput)

    @app.post("/api/identity/{iid}/accounts", status_code=201, openapi_extra=account_docs)
    def add_account(iid: str, data=account_body, database=storage):
        return identity.add_account(database, config.SECRET_KEY, iid, data)

    @app.get("/api/identity/{iid}/accounts/{aid}")
    def get_account(iid: str, aid: int = ApiPath(ge=1, le=999_999_999), database=storage):
        return identity.get_account(database, iid, aid)

    status_body, status_docs = json_input(schemas.AccountStatusInput)

    @app.patch("/api/identity/{iid}/accounts/{aid}", openapi_extra=status_docs)
    def update_account(iid: str, aid: int = ApiPath(ge=1, le=999_999_999), data=status_body, database=storage):
        return identity.set_account_status(database, iid, aid, data["status"])

    @app.delete("/api/identity/{iid}/accounts/{aid}")
    def delete_account(iid: str, aid: int = ApiPath(ge=1, le=999_999_999), database=storage):
        identity.remove_account(database, iid, aid)
        return {"removed": True}

    report_body, report_docs = json_input(schemas.ReportInput)

    @app.post("/api/reports", status_code=201, openapi_extra=report_docs)
    def submit_report(data=report_body, database=storage):
        return reports.submit(database, data)

    @app.get("/api/reports/{reference}")
    def get_report(reference: str, database=storage):
        return reports.lookup(database, reference)

    @app.post("/api/reports/{reference}/simulate-next")
    async def advance_report(reference: str, request: Request, database=storage):
        await read_body(request, 1024)
        return await run_in_threadpool(reports.advance, database, reference)

    def api_route_error(request):
        allowed = {method for route in app.routes[:-1]
                   if route.matches(request.scope)[0] == Match.PARTIAL for method in route.methods}
        if allowed:
            return error_response(405, "Method not allowed.", headers={"Allow": ", ".join(sorted(allowed))})
        return error_response(404, "Unknown API route.")

    @app.api_route("/{path:path}", methods=["GET", "HEAD"], include_in_schema=False)
    def frontend(path: str, request: Request):
        if path == "api" or path.startswith("api/"):
            return api_route_error(request)
        target = safe_static_path(root, "/index.html" if path.rstrip("/") in PAGES else "/" + path)
        if target is None:
            raise ApiError(404, "Not found.")
        return FileResponse(target)

    return app


app = create_app()
