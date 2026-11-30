# Security Policy

## Reporting a vulnerability

Do not publish secrets or exploit details in public issues. Report suspected vulnerabilities privately to the repository owner through GitHub's private vulnerability reporting feature, if enabled.

## Secrets and credentials

- Never commit API tokens, passwords, private keys, session cookies, recovery codes, or production environment files.
- Store deployment secrets in Vercel Environment Variables.
- Use least-privilege API tokens and rotate any token that may have been exposed.
- Keep all provider credentials on the server. Browser code must never receive provider API tokens.

## Data and privacy

The current application uses browser localStorage for saved projects. This is device/browser-local storage, not a secure cloud database or account-based synchronization. Do not store sensitive personal information there.

## Dependency and deployment hygiene

- Review dependency updates before merging.
- Run the production build before deployment.
- Check runtime logs after deployment.
- Do not deploy unreviewed changes directly to production.
