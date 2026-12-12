---
trigger: always_on
---

# MyGames Development & Deployment Workflow

Follow this strict workflow for all changes:

**LOCAL DEVELOPMENT → LOCAL TESTING → PUSH TO GITHUB → AUTOMATIC SERVER DEPLOYMENT → SERVER-SIDE TESTING**

- GitHub (`tempestjemsk-git/kidzone-arcade`, `main` branch) is the single source of truth.
- Do NOT use the server as the main place for manually editing code.
- All code must be written and tested locally on this laptop, then committed and pushed to GitHub.
- Every push to `main` automatically deploys the same revision to the Ubuntu VPS via GitHub Actions and Docker Compose.
- Each game must live in its own separate folder under `games/<game-name>/` containing its own game engine, code, and assets.
