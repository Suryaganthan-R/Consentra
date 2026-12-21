# Consentra

Helps Indian startups comply with the DPDP Act, 2023. It is not legal advice.

Rules for working on this repository are in [CLAUDE.md](CLAUDE.md); the product
specification is in [docs/SPEC.md](docs/SPEC.md).

## Run it locally

Needs Node 24 or newer and pnpm. PostgreSQL comes with the dev dependencies.

```sh
pnpm install
cp .env.example .env.local   # set BETTER_AUTH_SECRET and the Google OAuth values
pnpm db:local                # terminal 1: keeps PostgreSQL running
pnpm db:migrate              # terminal 2
pnpm dev
```

## Checks

```sh
pnpm typecheck
pnpm lint
pnpm test                          # unit and database tests, on a fresh database
pnpm exec playwright install chromium   # first time only
pnpm test:e2e
```

## Before the first production deployment

- **Database:** create a Supabase project in `ap-south-1`. Use it as plain PostgreSQL. Run
  `pnpm db:migrate` against the direct connection string, and give the app the transaction pooler
  string.
- **Vercel:** set every variable in `.env.example`, and the function region to Mumbai (`bom1`).
  Production refuses to start with Google, Upstash, Resend, Sentry or Inngest missing.
- **Google OAuth:** add `<APP_URL>/api/auth/callback/google` as a redirect URI.
- **Sentry:** choose the data region when creating the project; it cannot be changed later.
- **Inngest:** connect the app and point it at `<APP_URL>/api/inngest`. It sends task reminders
  at 09:00 IST.
- **Policies:** set `LEGAL_ENTITY_NAME`, `LEGAL_ADDRESS` and `CONTACT_EMAIL` to publish
  `/privacy` and `/terms`, after a lawyer has reviewed `content/legal/policies-v1.json`.
