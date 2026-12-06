# Verified test results

| Check | Result |
| --- | --- |
| Restored baseline suite from the GitHub checkout | 60/60 passed |
| `npm run build` | Passed |
| `python -m unittest discover -s tests -t .` against the build | 64/64 passed |
| Vite development proxy | Served a React route and forwarded a health request to FastAPI |
| Chromium browser workflow suite | Passed the scenarios below |

The migrated suite runs over real Uvicorn HTTP sockets. It covers bounded JSON and raw images, CORS, security headers, validation, live counters and persistence across server restarts. It also checks content minimisation and concurrent report status updates.

The browser suite checked direct navigation and active links on all ten routes. It submitted the fictional bank KYC and genuine-style alerts, checked suspicious and ordinary profiles, verified JPEG ELA and uploaded a PNG, created a demo identity, compared HMAC tokens for the same handle across two platforms, and paused, resumed and removed linked accounts. It saved a report and looked up the simulated status after reload. It verified safety guidance and browser history. The mobile drawer and keyboard focus return passed at 768, 390 and 320 px. Screenshots are in [screenshots/current](../screenshots/current/).

The tests ran on Linux with Python 3.12, Node 24 and headless Chromium. Windows setup is documented for PowerShell. Browser tests used fictional data and a separate SQLite file.
