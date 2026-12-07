# Digital Kavach AI

**One Trusted Identity. Multiple Legitimate Accounts. Safer Digital India.**

Built by **SHELD NETWORK**, Amrita Vishwa Vidyapeetham, Amaravati Campus, for Hack for Social Cause (HSC|AP|00132). This demonstration uses fictional data. The identity and report-review workflows are simulated. Image Analysis shows file-level clues, with deepfake classification reserved for future evaluation.

## Run the website

Run the commands from the project root. Use **Python 3.12** and **Node.js 22.12+** with npm.

### Windows PowerShell

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
npm.cmd ci
npm.cmd run build
.\.venv\Scripts\python.exe -m backend.app
```

### Linux and macOS

```bash
python3.12 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
npm ci
npm run build
.venv/bin/python -m backend.app
```

Open **http://127.0.0.1:8000**. FastAPI serves the built React app and API together. The server creates the SQLite database and schema on first launch. To edit the React app with hot reload, keep FastAPI running and launch `npm run dev` (Windows `npm.cmd run dev`) in another terminal. Open **http://127.0.0.1:5173**. Vite proxies API calls to FastAPI.

## Pages and workflows

| Route | Feature | Status |
| --- | --- | --- |
| `/` | Dashboard and quick scam check with real SQLite usage counts | Working |
| `/identity` | Consent and fictional nickname create a random demo identity | Simulated verification |
| `/accounts` | Link, view, pause, resume and remove legitimate demo accounts | Working HMAC-SHA256 tokens with simulated platform links |
| `/profile` | Check profile details with transparent findings and risk points | Rule-based |
| `/image` | Analyse JPEG/PNG metadata, JPEG recompression (ELA), OpenCV face regions and SHA-256 | Working file forensics |
| `/scam` | Explain risk scores, matched rules, defanged links and safer next steps | Rules-led, with optional advisory ML |
| `/report` | Validate a fictional report, save it and track it by reference | Working local storage and simulated review |
| `/safety` | Read safety recommendations and reach official reporting resources | Working |
| `/how` | Understand the demo, privacy model and feature labels | Working |
| `/future` | Planned multilingual, provenance, verification and platform integrations | Future |

Try the fictional bank KYC sample for a High risk result. The genuine-style OTP warning demonstrates negative phrasing. The image tool includes a synthetic JPEG with metadata clues and an ELA map.

## Stack and privacy

- **Frontend** — React, Vite, Tailwind CSS, React Router and Lucide.
- **Backend** — FastAPI and Pydantic wrap the existing scam, profile, image, identity and report services. The machine-readable contract is at `/api/openapi.json`. See the [API reference](docs/API_DOCUMENTATION.md).
- **Storage** — SQLite creates `demo_identities`, `linked_accounts`, `impersonation_reports`, `report_status_history` and `usage_counters`. The default database is `backend/data/kavach_demo.sqlite3`. The same database can be reused across restarts.
- Scam messages, profile-check inputs and images are processed in memory. Browser storage keeps only the current demo ID and recent report references. Profile and scam URLs are inspected as text. Report lookup returns status information and a timeline. Reports remain local.
- Same-origin API calls, allow-listed cross-origin access, streamed size limits, content checks, parameterised SQL, restrictive security headers, IP-based throttling and masked operational logs support the demo. Demo IDs and report references act as access tokens. Use fictional data in a private demo.

### Optional ML

The site runs with rules alone by default. Export a trusted local `scam_model.joblib` from [the Colab notebook](notebooks/digital_kavach_colab.ipynb) and put it in `backend/models/` or set `DKA_MODEL_PATH`. Install the optional requirements and restart FastAPI. Only load a model file you created or trust. The model can lift Low or Inconclusive to Medium at a score of at least 0.80. High risk requires rule findings. This release was exercised with rules and with test doubles for the optional ML decision logic. Real-world fraud detection accuracy remains unevaluated.

## Testing

Build the frontend with `npm run build`, then install the test dependencies in the Python environment. The hybrid tests train a tiny fixture model with scikit-learn and joblib.

```bash
python -m pip install -r requirements-optional.txt
python -m unittest discover -s tests -t .
```

**64 of 64 tests passed.** Coverage includes the rules, hybrid decision logic, image checks, FastAPI contracts, validation and headers, report concurrency, and SQLite persistence across restarts.

For browser testing, install `requirements-optional.txt`, run `python -m playwright install chromium`, then start the site with a disposable database and run:

```bash
python scripts/capture_screenshots.py --output /tmp/dka-screenshots
```

Use another output directory on Windows. The browser run passed all ten routes, dashboard counters, scam and profile results, JPEG analysis and PNG upload, identity and account workflows, report creation and status lookup, safety navigation, and responsive drawer checks at 768, 390 and 320 px. See [test details](docs/TESTING.md).

[Desktop dashboard](screenshots/current/desktop-dashboard.webp) · [Mobile dashboard](screenshots/current/mobile-dashboard.webp) · [Scam result](screenshots/current/scam-result.webp) · [Image analysis](screenshots/current/image-result.webp) · [Linked accounts](screenshots/current/linked-accounts.webp) · [Report form](screenshots/current/report-form.webp) · [Report status](screenshots/current/report-status.webp)

## Configuration and deployment

See [deployment instructions](docs/DEPLOYMENT.md) and [.env.example](.env.example) for a stable HMAC key, persistent storage, and production-build serving on a private demo host.
