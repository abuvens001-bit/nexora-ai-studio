# NEXORA platform readiness and implementation gates

This document tracks the eight platform capabilities requested for NEXORA AI Studio. A code build is not proof that an external provider, database, GPU worker, or object store is operational.

## Current implementation status

| Capability | Repository status | What is still required for production |
|---|---|---|
| AI video generation | Not implemented as a real render pipeline. Video Studio currently creates a human-editable production brief/storyboard. | Choose a video provider, implement its server-side API adapter, configure credentials, handle asynchronous job states, and verify an actual MP4 render. |
| AI image generation | An image route exists and calls Cloudflare Workers AI FLUX.1 schnell. Live generation has not been verified. | Working Cloudflare Workers AI credentials and a live request test. |
| Persistent backend | Not implemented. Projects and creative histories are browser-local. | Provision a managed PostgreSQL database, define migrations/schema, and implement authenticated server-side ownership and CRUD. |
| Durable task queue | Not implemented. Current AI requests are synchronous HTTP calls. | A persistent queue plus a worker/consumer, retry policy, idempotency, timeouts, and job status API. |
| MP4/object storage | Not implemented. Image results are returned inline; there is no durable video asset library. | Configure an object store (for example, Cloudflare R2 or S3-compatible storage), private upload/download flow, retention policy, and signed URLs. |
| GPU compute | Not provisioned. Vercel is the web/API host, not a dedicated GPU worker. Kaggle notebooks are not a production worker service. | Select and provision a GPU inference provider, define cost/usage limits, secure worker credentials, and deploy a worker that consumes queued jobs. |
| Mobile quality | Responsive CSS breakpoints already exist; this branch adds overflow/touch-target safeguards. | Run browser/device tests at narrow, medium, and desktop viewports, including real Android checks and regression testing. |
| Security | Existing security headers and secret scanning workflow are present. This branch adds shared API rate limiting and JSON content-type checks. | Configure distributed rate-limit storage, run dependency and runtime security checks, verify auth/authorization, and review production headers/logs. |

## Changes in this branch

- Shared rate limiter supports Upstash Redis REST with an atomic Redis script.
- If Redis credentials are absent, a process-local fallback is used for development only. It is not a distributed production limit.
- If Redis is configured but unavailable, requests fail closed with HTTP 429.
- AI text and image endpoints use the shared limiter.
- Image and text generation endpoints reject non-JSON request bodies.
- Environment templates document optional Upstash settings; no secrets are stored in Git.
- Small-screen CSS prevents horizontal overflow and improves touch-target sizing.

## Required environment variables

Already used:
- `CLOUDFLARE_ACCOUNT_ID`
- `CLOUDFLARE_API_TOKEN`
- `CLOUDFLARE_MODEL` (optional)

Recommended for production rate limiting:
- `UPSTASH_REDIS_REST_URL`
- `UPSTASH_REDIS_REST_TOKEN`

Never commit real credentials or paste them into source files.

## Acceptance gates

1. Build and secret scan must pass on the feature branch.
2. API tests must cover valid JSON, malformed JSON, oversized bodies, missing credentials, provider errors, timeout, and rate-limit behavior.
3. A real image generation must be tested with authorized Cloudflare credentials.
4. A real video render must be tested after a provider is selected and configured.
5. Durable jobs and MP4 storage must be tested across a worker restart; localStorage or in-memory state does not satisfy this requirement.
6. Mobile checks must cover actual viewport behavior and a real Android browser.
7. Security review must verify server-side secret handling, rate limiting, authorization, upload/download access, and dependency advisories.

## Important

Do not mark a capability complete based on a placeholder, a successful Next.js build, or an unconfigured provider integration. Do not deploy this branch to production until the user explicitly approves.
