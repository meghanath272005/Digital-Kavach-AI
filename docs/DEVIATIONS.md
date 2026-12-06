# Implementation notes

The earlier build used static JavaScript and Python's standard library HTTP server because the team built it offline. This release restores the source directory layout documented in the design case study and runs React, Vite, Tailwind CSS, FastAPI and Pydantic.

The rules, image processing, HMAC functions, status timeline and SQLite schema come from the original service modules. FastAPI retains the documented REST endpoints and the structured `error` payload. The adapter uses streamed body limits, strict request types and standard 405 responses for unsupported methods. Older hash bookmarks for known routes redirect to the equivalent clean paths.

The SQLite transaction boundaries now keep concurrent report progression ordered and apply the account cap when the write is made. Account handles with different letter casing match the same platform token and are treated as duplicates for new links. OpenCV 4.13 is pinned because the installed 5.x build removed the Haar cascade API. The website continues to support metadata and ELA clues alongside the classical face-region detector.

A trained model remains optional. The preview runs with rules alone. OTP warnings, rule thresholds, defanged links, advisory model limits, report privacy and the five persistent tables carry over from the existing design.
