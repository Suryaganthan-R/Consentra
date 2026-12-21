# PART A — Project rules

## What we are building

A **production-grade SaaS web application** that helps Indian startups comply with the
Digital Personal Data Protection Act, 2023 and the DPDP Rules, 2025. Product name: **Consentra**.

This is **not a demo**. Real users, real companies, real money.

## Non-negotiable rules

1. **No fake data, anywhere.** No seeded dashboards, no dummy numbers, no placeholder
   testimonials, no fake customer logos, no "Lorem ipsum", no fake stats on the landing page.
   - Every number on screen comes from the database or is computed from real user input.
   - When there is no data yet, show a **designed empty state** that tells the user what to do next.
   - Marketing copy must not claim customers, certifications, awards or partnerships we don't have.
2. **No mock implementations.** No `// TODO: implement`, no functions that return hard-coded
   values, no fake API responses, no `setTimeout` pretending to save. If a feature isn't ready,
   it isn't shown (use a feature flag), rather than faked.
3. **Legal content is real and traceable.** Every assessment question, checklist item, deadline
   and template must reference the specific section of the DPDP Act 2023 or rule of the DPDP
   Rules 2025 it comes from (store this in the content files). Never invent legal obligations,
   deadlines or penalty amounts. If unsure, mark the item `needsLegalReview: true` and tell me.
   All legal content lives in versioned files under `content/` so a lawyer can review it.
4. **Multi-tenant safety.** Every database query that touches customer data must be scoped by
   `organizationId` and the user's membership must be checked on the server. Never trust an
   ID that comes from the client without checking ownership.
5. **Security first** (this product is sold by a security engineer — it will be pentested):
   - Validate every input with Zod on the server (Server Actions and API routes).
   - Rate-limit auth, public APIs, the consent endpoint and the rights-request portal.
   - Secure headers (CSP, HSTS, X-Frame-Options/frame-ancestors, Referrer-Policy, Permissions-Policy).
   - No secrets in client code. Env vars validated at startup with Zod (`src/env.ts`).
   - Audit-log every important action (who, what, when, org, IP, user agent).
   - Consent records are **append-only** — never update or delete them; a withdrawal is a new record.
6. **Ask before big decisions.** If the spec is unclear, or a choice affects the data model,
   pricing, or legal content, stop and ask me instead of guessing.
7. **Build in phases** (see PART B). Finish, test and commit one phase before starting the next.
   Don't scaffold every feature at once.

## Tech stack (use exactly this unless I approve a change)

- **Framework:** Next.js (latest stable, App Router) + TypeScript (`strict: true`)
- **Styling:** Tailwind CSS + shadcn/ui (Radix primitives) — customised to our design system, never default-looking
- **Animation:** Motion (`motion/react`, formerly Framer Motion) for UI and micro-interactions;
  GSAP + ScrollTrigger for scroll-driven zoom/pin sequences on marketing pages; Lenis for smooth scrolling
- **Database:** PostgreSQL hosted in India (Mumbai region — Neon or Supabase `ap-south-1`)
- **ORM:** Drizzle ORM + drizzle-kit migrations (every schema change is a migration file)
- **Auth:** Auth.js (NextAuth v5) with **Google OAuth** only, database sessions via the Drizzle adapter
- **Background jobs / cron:** Inngest (deadline reminders, website scans, report generation)
- **Email:** Resend + React Email templates
- **PDF reports:** `@react-pdf/renderer` (server-side)
- **Rate limiting / cache:** Upstash Redis (`@upstash/ratelimit`)
- **Forms:** React Hook Form + Zod
- **Tables:** TanStack Table; **Charts:** Recharts (styled to our design system)
- **Command palette:** `cmdk`
- **Errors/monitoring:** Sentry
- **Payments (Phase 3):** Razorpay Subscriptions
- **Testing:** Vitest (unit), Playwright (end-to-end), plus type-check and lint in CI
- **Hosting:** Vercel (Pro plan — commercial use) for the app; Inngest cloud for jobs
- **Package manager:** pnpm

## Code conventions

- `src/app` — routes. `(marketing)` route group for public pages, `(app)` for the signed-in app,
  `portal/[orgSlug]` for the public rights-request portal, `api/v1` for public APIs.
- `src/server` — all server-only logic (db, auth, services). Mark files with `import "server-only"`.
- `src/server/services/*` — business logic, one file per module. UI never talks to the DB directly.
- `src/components/ui` — design-system primitives; `src/components/motion` — reusable animation wrappers.
- `content/` — legal and educational content (JSON/MDX), versioned, with source references.
- `packages/consent-sdk` — the embeddable consent SDK (separate build, no React, framework-free TypeScript).
- Server Actions for mutations from the app; REST under `/api/v1` for SDK and external integrations.
- Every mutation: validate → authorise (membership + role) → execute in a transaction → audit log → revalidate.
- Errors: typed result objects for expected failures, never leak stack traces to the client.
- Dates stored in UTC, displayed in `Asia/Kolkata` unless the org sets another timezone.

## Design system

**Feel:** premium B2B SaaS (think Linear, Vercel, Stripe, Vanta) — calm, precise, confident.
Professional first; animation adds life but never gets in the way of work.

**Fonts (all free, loaded via `next/font`):**
- UI and body: **Geist Sans**
- Large display headings on marketing pages: **Instrument Serif** (italic accents on key words) paired with Geist Sans
- Numbers, IDs, code, API keys: **Geist Mono**
- Use tight letter-spacing on large headings (`-0.02em` to `-0.04em`), comfortable line-height for body.

**Colour:** define CSS variables as design tokens (light + dark themes, dark by default on marketing).
- Base: near-black ink (`#0A0B0F`) and warm off-white (`#FAFAF7`)
- Accent: one confident accent (e.g. deep emerald `#10B981` family or electric indigo) — pick one and use it sparingly
- Status colours for compliance: success, warning, danger, info — accessible contrast (WCAG AA minimum)
- Subtle gradients, grain/noise texture and soft glows on marketing pages; flat and clean inside the app

**Layout:** 8px spacing grid, generous whitespace, max content width ~1200px, rounded corners (8–16px),
hairline borders instead of heavy shadows.

## Animation rules

Everything interactive must respond to the user — but motion must feel expensive, not flashy.

**Mouse interactions (all interactive elements):**
- Buttons: subtle lift/scale on hover (1.02), press-down on active (0.97), spring easing; primary CTAs get a
  magnetic pull toward the cursor and a moving sheen/gradient border
- Cards: 3D tilt toward the cursor (max ~6°) with a cursor-following spotlight/glow on the border
- Links: animated underline that draws from left to right
- Icons: small morph/rotate on hover; nav items get a sliding active indicator (`layoutId`)
- Tables: row highlight that slides between rows; tooltips fade + scale from their trigger

**Keyboard interactions:**
- Every focusable element has an animated `:focus-visible` ring (grows in, accent colour) — never remove focus outlines
- `⌘K` / `Ctrl+K` command palette that scales and blurs in; arrow-key selection animates between items
- Keyboard shortcuts for main navigation (`G then D` → dashboard, etc.), shown in tooltips
- Pressing a key on a focused button plays the same press animation as clicking
- Form fields: label floats, border animates to accent on focus, error messages shake gently and slide in

**Scroll (marketing pages):**
- Hero: product screenshot starts tilted in perspective and **zooms/flattens into full view** as you scroll (GSAP ScrollTrigger, scrubbed)
- **Zoom-through section transitions:** pinned sections where content scales up and the next section emerges from it
- Feature sections: product UI panels zoom in from 0.85 → 1 with blur → sharp; text reveals word by word
- Parallax depth layers on background shapes; a progress bar for long pages
- Numbers that are real (e.g. "18 months phased rollout", "₹250 crore maximum penalty" — only legally sourced facts) count up when in view
- Smooth scrolling with Lenis (disabled for users who prefer reduced motion)

**Inside the app:**
- Page transitions: quick fade + slight upward slide (≤250ms) — work must never feel slow
- Compliance score: animated radial gauge that fills on load; task completion triggers a satisfying check animation
- Lists: staggered entrance; added/removed items animate their layout (`AnimatePresence`, `layout`)
- Skeleton loaders with shimmer instead of spinners; optimistic UI for quick actions
- Toasts slide in and stack

**Performance and accessibility rules for animation:**
- Animate only `transform` and `opacity` (and `filter` sparingly). Target 60fps.
- Respect `prefers-reduced-motion`: replace movement with simple fades, disable Lenis, scroll zoom and tilt.
- No animation may block input or delay a page from becoming usable.
- Lighthouse targets: Performance ≥ 90 on marketing pages, Accessibility ≥ 95 everywhere.
- Load GSAP/Lenis only on marketing pages (dynamic import), not in the app bundle.

## Quality bar before any phase is "done"

- `pnpm typecheck`, `pnpm lint`, `pnpm test` and `pnpm test:e2e` all pass with zero errors
- Every new service function has unit tests, including **tenant-isolation tests** (user from org A cannot
  read or change org B's data)
- Playwright tests cover the main flow of the phase
- No console errors or warnings in the browser
- Works on mobile (375px), tablet and desktop; keyboard-only navigation works
- Every page has loading, empty and error states
- Migrations run cleanly on a fresh database
- Summarise what you built, what you tested, and anything that needs my decision or legal review

## Never do

- Never commit `.env` files or secrets
- Never disable TypeScript strict mode, ESLint rules or tests to make something pass
- Never store Aadhaar numbers or other identifiers from end users in plain text — store hashes or masked values only
- Never add analytics or trackers to our own site without a consent banner (we sell consent — we must follow it ourselves; use our own SDK)
- Never claim the product makes a company "100% compliant" or gives legal advice — it helps them comply

---

# Approved changes (override the text above)

Approved by the owner on 2026-12-21.

- **Auth:** Better Auth instead of Auth.js v5, which was still in beta. Still Google OAuth only, with
  database sessions via the Drizzle adapter.
- **Database:** Supabase (`ap-south-1`), used as plain PostgreSQL. Neon has no India region.
- **Accent colour:** electric indigo, so that green means only "success".
- **Email:** Resend is set up in Phase 0 for invitations.
- **Local development and tests:** PostgreSQL 17 from the `embedded-postgres` dev dependency.
- **Data model:** `organizations.timezone`, `invitations.invited_by` and `invitations.revoked_at` are
  added; `audit_logs` is append-only and survives an organization's deletion.
