# NEXORA AI STUDIO

A Next.js workspace for NEXORA content planning, scripts, research, and AI-assisted creative projects.

## Project status

This repository is being prepared as the source-of-truth for the existing Vercel deployment. The original deployed application contains:
- Overview, Script Studio, Research Lab, Projects, and Security sections
- A server-side `/api/generate` endpoint using Cloudflare Workers AI
- Browser-local project storage under `nx-projects`

**Important:** browser-local projects are stored on the current device/browser only; they are not yet synchronized to a cloud database. Provider names in the interface do not imply that every provider integration is active.

## Stack

- Next.js 15
- React 19
- Vercel deployment
- Cloudflare Workers AI (server-side API)

## Local development

1. Install Node.js 20 or newer.
2. Install dependencies: `npm install`
3. Copy `.env.example` to `.env.local`.
4. Set the Cloudflare credentials in Vercel or your local untracked `.env.local`.
5. Start the app: `npm run dev`
6. Build-check before publishing: `npm run build`

Never commit `.env.local` or real credentials.

## Required server environment variables

Set these in Vercel Project → Settings → Environment Variables:

- `CLOUDFLARE_ACCOUNT_ID`
- `CLOUDFLARE_API_TOKEN`

Use a Cloudflare API token scoped only to the required Workers AI permissions. Keep it server-side; do not prefix it with `NEXT_PUBLIC_`, expose it in browser code, or paste it into GitHub.

Optional:
- `CLOUDFLARE_MODEL` — model identifier supported by the account.

After changing environment variables, redeploy the project.

## Security baseline

- Secrets belong in Vercel Environment Variables or local untracked environment files.
- `.env*` files are ignored except this safe template.
- Do not commit API tokens, passwords, private keys, recovery codes, or personal data.
- Keep AI requests on server routes; never call Cloudflare with the API token from the browser.
- Review dependency updates and deployment logs.
- Rotate a token immediately if it is accidentally exposed.

## Known limitations to address

- Projects are currently stored in localStorage, not a cloud database.
- AI generation has previously returned Cloudflare authentication errors and request timeouts; successful generation still needs a live test.
- Image/video provider integrations, user accounts, cloud sync, and collaboration are not confirmed as implemented.

## Deployment

The intended hosting platform is Vercel. Connect this repository to the existing Vercel project only after the complete application source has been committed and a successful preview build has been verified.


## Platform readiness

See [docs/PLATFORM_READINESS.md](docs/PLATFORM_READINESS.md) for the implementation status and acceptance gates for video generation, image generation, persistent backend, durable jobs, MP4 storage, GPU compute, mobile QA, and security. Do not treat a successful build as proof that external services are configured or working.

For production-grade distributed API rate limiting, configure `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` as server-side environment variables. Without them, the rate limiter falls back to per-instance memory and is suitable only for development.
