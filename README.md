# NEXORA AI STUDIO

A Next.js workspace for NEXORA content planning, scripts, research, and AI-assisted creative projects.

## Project status

The application includes:
- Overview, Script Studio, Research Lab, Projects, and Security sections
- A server-side `/api/generate` endpoint using Cloudflare Workers AI
- Browser-local project storage under `nx-projects`

**Important:** browser-local projects are stored on the current device/browser only; they are not synchronized to a cloud database. Provider names in the interface do not imply that every provider integration is active.

## Stack

- Next.js 15
- React 19
- Vercel deployment
- Cloudflare Workers AI (server-side API)

## Local development

1. Install Node.js 20 or newer.
2. Install dependencies: `npm install`
3. Copy `.env.example` to `.env.local`.
4. Set the Cloudflare credentials and, if using the agent API, a private agent token.
5. Start the app: `npm run dev`
6. Build-check before publishing: `npm run build`

Never commit `.env.local` or real credentials.

## Server environment variables

Set these in Vercel Project → Settings → Environment Variables:

- `CLOUDFLARE_ACCOUNT_ID`
- `CLOUDFLARE_API_TOKEN`
- `NEXORA_AGENT_TOKEN` (only if enabling the private ChatGPT Agent API)

Optional:
- `CLOUDFLARE_MODEL` — model identifier supported by the account.

Use a Cloudflare API token scoped only to the required Workers AI permissions. Keep all secrets server-side; do not prefix them with `NEXT_PUBLIC_`, expose them in browser code, or paste them into GitHub.

### Private ChatGPT Agent API

This repository provides a limited, bearer-token-protected API:

- `GET /api/agent/v1/health` — authenticated connection check and capability list.
- `POST /api/agent/v1/generate` — authenticated content generation using the existing server-side Cloudflare route.
- `GET /api/agent/v1/openapi` — public OpenAPI description for configuring a supported ChatGPT Action.

The agent token must be a unique random secret of at least 32 characters, stored as the Vercel environment variable `NEXORA_AGENT_TOKEN`. Do not reuse a GitHub, Google, Vercel, or Cloudflare password/token. Do not share the token in a public repository, URL, query string, browser code, or screenshots. Use HTTPS only. Rotate the token by replacing the Vercel environment variable and redeploying.

The integration is intentionally limited to generation and health checks. It does not grant access to account settings, project files, credentials, billing, or deployment controls. Generation is synchronous and is not a background job queue.

**Deployment protection note:** Vercel Authentication / SSO may block external ChatGPT Actions from reaching preview and deployment URLs. Do not disable project-wide protection to make the API work. Use a supported custom domain with a narrowly scoped access exception or another Vercel-supported automation bypass, if available, and keep the bearer token enabled. Verify the deployed endpoint before connecting an Action.

The OpenAPI document is available at `/api/agent/v1/openapi`. A ChatGPT Action must be configured by the account owner in a ChatGPT surface that supports Actions, using HTTP Bearer authentication and the `NEXORA_AGENT_TOKEN`. This code change alone does not connect this chat or create autonomous background access.

## Security baseline

- Secrets belong in Vercel Environment Variables or local untracked environment files.
- `.env*` files are ignored except safe templates.
- Do not commit API tokens, passwords, private keys, recovery codes, or personal data.
- Keep AI requests on server routes; never call Cloudflare with the API token from browser code.
- Review dependency updates and deployment logs.
- Rotate any token immediately if it is accidentally exposed.

## Known limitations

- Projects are currently stored in localStorage, not a cloud database.
- AI generation has previously returned Cloudflare authentication errors and request timeouts; successful generation still needs a live test.
- The agent API generates text and production briefs; it does not render video.
- Image/video provider integrations, user accounts, cloud sync, and collaboration are not confirmed as implemented.

## Deployment

The intended hosting platform is Vercel. Preview and production deployments must be build-verified before enabling external integrations.
