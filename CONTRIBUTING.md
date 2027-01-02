# Contributing

## Local development

1. Install Node.js 22 (see `.nvmrc`) and npm.
2. Clone the repository and run `npm ci`.
3. Copy `.env.example` to `.env.local` and fill in the variables documented there. You will need valid Clerk and Liveblocks credentials for full app behavior.
4. Run `npm run dev` and open the local URL shown in the terminal.

## Branches and pull requests

- Open pull requests against `main` for substantive changes.
- Keep branches focused on a single feature or fix.
- Ensure `npm run lint`, `npm run typecheck` and `npm test` pass before opening a PR. CI also runs `npm run build` with a placeholder Clerk publishable key; no secrets are needed to build.

## Secrets and configuration

- Never commit API keys, tokens, or `.env` files.
- Use environment variables or your host’s secret manager in production.
