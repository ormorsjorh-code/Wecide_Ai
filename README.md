# WECIDE AI

WECIDE AI is a purple, responsive AI assistant project for Android and the web, with a desktop-friendly web interface.

## Current stage

This repository starts with a safe, API-backed assistant foundation:
- responsive chat UI for phone, tablet and desktop;
- server-side AI provider proxy (API keys stay on the server);
- configurable OpenAI-compatible endpoint and model;
- request validation and basic health endpoint.

Android packaging, persistent memory, connected tools and approval-based agent actions are planned stages—not implemented yet.

## Run locally

1. Install Node.js 20 or newer.
2. Copy `.env.example` to `.env` and set `AI_API_KEY`, `AI_BASE_URL` and `AI_MODEL`.
3. In `server/`, run `npm install` and `npm start`.
4. In `web/`, run `npm install` and `npm run dev`.

The server listens on port 8787; Vite serves the web app on port 5173 and proxies `/api` requests.

Never put provider API keys in frontend code or commit a real `.env` file.

## Safety and permissions

WECIDE AI does not execute arbitrary commands, access private device data, or modify repositories on its own. Future integrations must use explicit user approval before consequential actions.

## Accounts and plans

- **Free**: creation assistance for `.exe` projects only.
- **Pro**: `.exe` projects and Minecraft mods/add-ons.
- **Maks**: other permitted project types, excluding `.apk`.
- **Owner**: all permitted project types. Malware and trojans are not supported on any plan.

New registrations receive Free. Passwords are 6–16 characters and may contain Latin letters, digits, periods, hyphens and underscores. Passwords are stored as salted scrypt hashes, never as plain text.

The reserved owner username is **WecideOficall**. It is created on first server startup only when `WECIDE_BOOTSTRAP_PASSWORD` is set in the server's private environment. Do not put that value in Git, frontend code, or public issue comments. The owner can promote or demote other accounts in the admin panel; promoted admins receive Owner plan permissions. Owner upgrade requests can be sent to **ormorsjorh@gmail.com**; approval is manual, not automatic.

Plan checks are a basic request classifier, not a payment system or a guarantee that every generated artifact can be built. Production deployment still needs persistent storage, HTTPS, rate limiting, email verification, and secure secret management.
