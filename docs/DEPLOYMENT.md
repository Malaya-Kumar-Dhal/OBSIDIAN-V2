# OBSIDIAN Deployment & Operations

## Prerequisites

- Node.js 22+ (`npm start` executes `tsx server.ts`, with `tsx` installed as a production dependency).
- `npm` for installing dependencies from `package.json` and `package-lock.json`.

## Environment Configuration

Configure the following environment variables (see `.env.example`):

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `GEMINI_API_KEY` | No | unset | Enables live server-side Gemini inference. Leave unset for full offline deterministic mode. |
| `ADMIN_PASSCODE` | Recommended for shared/prod | `""` | Server-side passcode for `/api/admin/*` endpoints. Always set this before exposing a deployment publicly. |
| `GEMINI_MODEL` | No | `gemini-helium` | Default model from allowlist: `gemini-helium` or `gemini-3.5-flash-lite`. |
| `APP_URL` | No | platform-injected | Canonical public URL of the running service. |

In AI Studio, configure `GEMINI_API_KEY` and `ADMIN_PASSCODE` in **Settings > Secrets**. Never commit real secrets to source control.

## Reproducible Setup & Verification

```bash
npm install
npm test
npm run lint
npm run build
```

## Running the Server

- **Development (port 3000):**
  ```bash
  npm run dev
  ```
  Runs `tsx server.ts` with Express serving API routes and Vite middleware serving the SPA on port `3000`.
- **Production / Render:**
  - Build command: `npm ci --include=dev && npm run build`
  - Start command: `npm start` (`tsx server.ts`, binds `0.0.0.0` on `process.env.PORT || 3000`)
  - Environment: `NODE_ENV=production`

## Post-Deployment Security Checklist

1. **Set `ADMIN_PASSCODE`:** If `ADMIN_PASSCODE` is left empty, the first visitor to `/api/admin/auth/claim` can set the admin passcode. Always configure `ADMIN_PASSCODE` prior to sharing or deploying.
2. **Verify AI Mode:** Log into the Admin Console to confirm whether Gemini is `Key Set · Unverified` or `Verified Live`. Use **Verify Live Inference** only after `GEMINI_API_KEY` is configured via environment secrets.
3. **Zero Client Secret Exposure:** Confirm no API keys are embedded in `VITE_*` variables or browser storage. Admin Bearer tokens live exclusively in React memory and clear on refresh or logout.
4. **Synthetic Safety:** Keep scenario customization limited to `.example` domains and synthetic placeholders.
