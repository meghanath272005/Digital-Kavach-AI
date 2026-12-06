# Deploy a private demo

Serve the React build and FastAPI from one origin. Provision Python 3.12, Node.js 22.12+ and a writable persistent directory for SQLite. Run all commands from the project root.

```bash
npm ci
npm run build
python -m pip install -r requirements.txt
```

Configure the server using environment variables or `.env`. Generate a stable key using `python -c "import secrets; print(secrets.token_hex(32))"` and store it as a secret in your host configuration.

| Setting | Demo host value |
| --- | --- |
| `DKA_HOST` | `0.0.0.0` when the host proxy needs access |
| `DKA_PORT` | The port assigned by the host, or `8000` |
| `DKA_DB_PATH` | An absolute file path on persistent storage, e.g. `/var/lib/kavach/kavach_demo.sqlite3` |
| `DKA_SECRET_KEY` | A long, independently generated secret |
| `DKA_CORS_ORIGINS` | Empty for the integrated build. List explicit origins for a separately hosted client |
| `DKA_RATE_LIMIT_PER_MIN` | `60` by default. Image routes have a separate budget |
| `DKA_MODEL_PATH` | Optional trusted local model file |

Start the service using `python -m backend.app` and verify `GET /api/health` and `GET /api/dashboard/stats`. Use a single process behind the host's HTTPS and access controls. Keep the app behind private access with fictional data. It has capability-style identifiers, local storage and a simulated report timeline. Configure backups and retention for the SQLite file. Approved identity-provider and platform submission integrations are future work.

GitHub Pages can serve a separate static build only if a compatible FastAPI host is also configured. The default setup uses relative API URLs with same-origin serving. Windows local setup is in the [README](../README.md#run-the-website).
