# PART B — Product specification

## 1. Product summary

**Consentra** helps Indian startups (5–200 employees) get ready for the Digital Personal Data
Protection Act, 2023 and DPDP Rules, 2025 — and prove it to clients and investors.

**Promise:** "Get DPDP-ready in 7 days. Pass client security reviews and investor due diligence
without hiring a lawyer."

**Who uses it:**
- **Owner / Admin** — founder or CTO who signs up and sets things up
- **Member** — team members assigned tasks (engineering, ops, support)
- **Viewer** — read-only (e.g. an advisor or auditor)
- **Data Principal** (the startup's end users) — never logs in; only sees the consent banner and
  the public rights portal, branded as the startup

**Important framing (show in UI and terms):** the product helps companies comply; it is not legal advice.

## 2. Modules

### 2.1 Onboarding
- Sign in with Google → create or join an organization (name, slug, website, industry, size, logo)
- Invite teammates by email (signed, expiring invite links) with a role
- Guided first-run checklist on the dashboard

### 2.2 DPDP Readiness Assessment
- Guided questionnaire, grouped by topic: data collection, notice, consent, purpose & retention,
  security safeguards, breach readiness, rights handling, children's data, vendors/processors, grievance
- Each question: id, text, help text, answer type, **source reference (Act section / Rule number)**,
  weight, and the task(s) it creates when the answer shows a gap
- Questions stored in `content/assessment/vX.json` — versioned; answers record which version they used
- Save progress automatically; resume anytime
- Output: **readiness score** (0–100, weighted), score by topic, and an auto-generated **task plan**
- Re-take any time; keep history to show progress over time

### 2.3 Tasks
- Generated from assessment gaps or created manually
- Fields: title, description, source reference, priority, assignee, due date, status, linked module
- Kanban + list views, filters, comments, activity history
- Email reminders for upcoming/overdue tasks (Inngest cron)
- Completing linked work (e.g. publishing a notice) auto-completes the task

### 2.4 Data Map (data inventory)
- Records of **what** personal data is collected (category library: contact, identity, financial,
  health, location, device, children's data, etc.), **from whom** (customers, employees, applicants,
  vendors), **why** (purpose), **where** it is stored (systems), **who** has access, **retention period**,
  and **legal basis** (consent or legitimate use, with reference)
- **Systems library** of popular tools used by Indian startups (AWS, GCP, Firebase, Supabase, HubSpot,
  Zoho, Freshdesk, Razorpay, Cashfree, Google Workspace, Slack, Mixpanel, etc.) — pick from list or add custom
- Systems double as the **vendor/processor register**: hosting location, contract/DPA status, review date
- Visual map view (data categories → purposes → systems) with animated connections
- Export as CSV and as part of the compliance report

### 2.5 Notices & Policies
- **Notice builder**: generates the consent notice from the Data Map (data, purposes, rights, how to
  withdraw, grievance contact, how to complain to the Data Protection Board)
- Languages: English first; architecture supports Indian languages (Hindi, Tamil, etc.) — translations
  are added as reviewed content, never machine-translated without a review flag
- **Policy templates**: privacy policy, data retention policy, breach response policy, internal data
  handling policy, vendor DPA clauses — filled from org data, editable rich text
- Every notice/policy is **versioned**; publishing creates an immutable version with a public URL
- Templates in `content/templates/` with `needsLegalReview` flags until a lawyer signs off

### 2.6 Consent Management
- **Properties**: each website or app the org registers (name, type, allowed origins / app package IDs)
  gets a public key
- **Purposes**: defined per property (e.g. "Essential", "Analytics", "Marketing via WhatsApp"),
  each linked to a published notice version
- **Consent SDK** (`packages/consent-sdk`):
  - Framework-free TypeScript, < 20 KB gzipped, served from our domain/CDN, versioned URLs
  - Renders a customisable, accessible banner + preferences modal (org's colours, logo, language)
  - Blocks tagged scripts (`type="text/plain" data-consent="analytics"`) until consent is given
  - Exposes `Consentra.getConsent()`, `Consentra.onChange()`, `Consentra.openPreferences()`
  - Sends records to `POST /api/v1/consent` with the property public key; origin checked against allowlist
- **Consent ledger**: append-only table — principal identifier (pseudonymous ID or hashed email/phone),
  property, purposes granted/denied, notice version, timestamp, IP (truncated), user agent, source
- **Consent API** (server-to-server, secret key): check a principal's current consent per purpose
- Dashboard: consent rates by purpose over time, recent records, search by principal identifier
- Phase 3+: Android / React Native / Flutter SDKs

### 2.7 Rights Requests Portal
- Public, branded page: `/portal/[orgSlug]` (and embeddable link) where Data Principals submit:
  access, correction, erasure, grievance, nominate
- Email OTP verification before a request is accepted; rate-limited; bot protection (Cloudflare Turnstile)
- Internal queue: status workflow (new → verifying → in progress → completed / rejected with reason),
  assignee, due date (computed from the content file's response timeline with its legal source),
  internal notes, secure reply to the requester
- Webhook to the org's backend on new/updated requests (signed with HMAC) so they can automate deletion
- Every action audit-logged; completion produces a proof record

### 2.8 Breach Response
- "Report an incident" workflow: what happened, when discovered, data and people affected, systems involved
- Deadline timers based on the Rules (sourced in `content/`), shown as countdowns
- Notification drafts for the Data Protection Board and for affected individuals, filled from incident data
- Incident timeline (events, actions, evidence file uploads to private storage), roles, post-incident review
- Breach response playbook (content) linked from the incident page

### 2.9 Reports & Trust Page
- **Compliance report PDF**: org details, readiness score and history, data map summary, vendors,
  published notices/policies, consent stats, rights-request stats, incident summary, open tasks —
  with generation date and a verification ID
- **Public trust page** (`/trust/[orgSlug]`, opt-in): published policies, privacy contact,
  security practices the org chooses to show
- **Questionnaire answer bank**: reusable answers to common client privacy/security questionnaire questions

### 2.10 Settings
- Organization profile, branding (logo, colour), grievance officer / DPO contact details
- Team & roles, invitations
- API keys (create, name, scope, revoke; shown once; stored hashed)
- Webhooks (endpoint, events, signing secret, delivery log with retries)
- Audit log viewer (filter by user, action, date)
- Billing (Phase 3)
- Data export and organization deletion (we must honour our own users' rights too)

### 2.11 Global app features
- `⌘K` command palette: navigate, search tasks/systems/requests, quick actions
- Notifications centre (in-app + email preferences)
- Dark and light themes
- Fully responsive; keyboard accessible

## 3. Marketing website (public)

Pages: Home, Product (one section per module), Pricing, Security, DPDP Guide (educational, sourced),
About, Contact, Privacy Policy, Terms, Trust page for Consentra itself, Sign in.

Home page structure:
1. Hero — headline with Instrument Serif accent, sub-headline, CTA "Start free assessment"; product
   screenshot that zooms and flattens on scroll
2. The problem — May 2027 deadline and obligations (sourced facts only, counters animate)
3. How it works — 4 steps (Assess → Map → Consent → Prove) in a pinned zoom-through sequence
4. Module showcase — real product UI screenshots (taken from the real app, not mockups), zoom-in reveals
5. Built for developers — SDK code snippet with typing animation
6. Security — how we protect data (India hosting, encryption, audit logs) — only true claims
7. Pricing preview → full Pricing page
8. FAQ (accordion with smooth height animation)
9. Final CTA + footer

**No testimonials, logos, or user counts until they are real.**

## 4. Pricing (configurable in DB, not hard-coded)

| Plan | Price | Includes |
|---|---|---|
| Free | ₹0 | Readiness assessment, score, task plan, 1 user |
| Starter | ₹2,999 / month | Data map, notices & policies, consent for 1 property, rights portal, 3 users |
| Growth | ₹7,999 / month | Everything + unlimited properties, API & webhooks, breach module, trust page, reports, 15 users |

Yearly billing at a discount. Feature gating enforced on the server, not just hidden in the UI.

## 5. Data model (starting point — refine with me before migrating)

- `users`, `accounts`, `sessions`, `verification_tokens` (Auth.js)
- `organizations` (id, name, slug, website, industry, size, logo_url, brand_color, plan, created_at)
- `memberships` (user_id, organization_id, role: owner | admin | member | viewer)
- `invitations` (org, email, role, token_hash, expires_at, accepted_at)
- `assessments` (org, content_version, status, score, topic_scores jsonb, completed_at)
- `assessment_answers` (assessment_id, question_id, answer jsonb)
- `tasks` (org, title, description, source_ref, priority, status, assignee_id, due_date, linked_entity)
- `task_comments`
- `data_categories`, `purposes`, `systems` (also vendors), `processing_activities` (joins category ×
  purpose × system with subjects, retention, legal_basis, access_roles)
- `documents` (notices & policies) and `document_versions` (immutable, published_at, public_slug)
- `consent_properties` (org, name, type, allowed_origins, public_key)
- `consent_purposes` (property, key, label, required, notice_version_id)
- `consent_records` (**append-only**; property, principal_id_hash, purposes jsonb, notice_version_id,
  ip_truncated, user_agent, source, created_at) — partitioned by month for scale
- `rights_requests` (org, type, requester_email_hash, requester_contact_encrypted, status, due_at, assignee)
- `rights_request_events`
- `incidents`, `incident_events`, `incident_files`
- `api_keys` (org, name, prefix, key_hash, scopes, last_used_at, revoked_at)
- `webhook_endpoints`, `webhook_deliveries`
- `notifications`, `audit_logs` (org, actor, action, entity, metadata, ip, user_agent, created_at)
- `subscriptions` (Phase 3)

Encrypt sensitive columns (requester contact details) with app-level encryption (AES-256-GCM, key from env).

## 6. Build phases

### Phase 0 — Foundation (do first)
- Repo setup, strict TS, lint, formatting, CI (GitHub Actions: typecheck, lint, test, e2e)
- Env validation, Drizzle + Postgres (Mumbai), migrations
- Auth.js with Google OAuth, sessions, protected routes, sign-out
- Organizations, memberships, roles, invitations, tenant-scoping helpers + tests
- Design system: tokens, fonts, Tailwind theme, core UI components, motion primitives
  (`<MagneticButton>`, `<TiltCard>`, `<Reveal>`, `<ZoomOnScroll>`, `<AnimatedFocusRing>` etc.)
- App shell: sidebar, top bar, command palette, theme toggle, toasts, notifications skeleton
- Audit logging, rate limiting, security headers, Sentry

### Phase 1 — Assess & plan
- Readiness assessment (content v1 with sourced questions), scoring, results page with animated gauge
- Tasks module (list + kanban), reminders via Inngest + Resend
- Dashboard with real data and empty states
- Marketing site: Home, Pricing, Security, legal pages — with the full scroll animation system

### Phase 2 — Map, notices, consent, rights
- Data Map + systems/vendor register
- Notice builder + policy templates + versioned publishing
- Consent properties, purposes, Consent SDK (web), consent ledger, consent API, consent dashboard
- Rights portal + request queue + webhooks
- Use our own consent SDK on our own marketing site

### Phase 3 — Prove & monetise
- Breach response module
- Compliance report PDF, trust page, questionnaire answer bank
- API keys management UI, webhook delivery logs
- Razorpay subscriptions + plan gating
- Mobile SDK (React Native / Android) — if time allows

## 7. Definition of production-ready (before first paying customer)

- All phases above pass the quality bar in PART A
- Legal content reviewed by a lawyer (`needsLegalReview` cleared)
- Own privacy policy, terms, and DPDP compliance for Consentra itself
- Backups enabled and restore tested; uptime monitoring and alerting on
- Self-pentest of the app (auth, IDOR / tenant isolation, XSS in the SDK and portal, CSRF, rate limits)
- Load test of `/api/v1/consent` (it receives traffic from every customer's website)
