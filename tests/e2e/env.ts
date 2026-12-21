export const E2E_PORT = 3100;
export const E2E_ENV = {
  APP_ENV: "test",
  APP_URL: `http://localhost:${E2E_PORT}`,
  DATABASE_URL: "postgresql://postgres:postgres@127.0.0.1:54331/consentra_e2e",
  BETTER_AUTH_SECRET: "test-only-secret-not-used-anywhere-else-000",
  // Not real credentials: they make the button render so the redirect to Google can be checked.
  GOOGLE_CLIENT_ID: "e2e-client-id",
  GOOGLE_CLIENT_SECRET: "e2e-client-secret",
  // Blank, so a developer's .env.local can never make tests reach real services.
  UPSTASH_REDIS_REST_URL: "",
  UPSTASH_REDIS_REST_TOKEN: "",
  RESEND_API_KEY: "",
  EMAIL_FROM: "",
  SENTRY_DSN: "",
  INNGEST_EVENT_KEY: "",
  INNGEST_SIGNING_KEY: "",
  // Placeholder details so the policy pages can be checked.
  LEGAL_ENTITY_NAME: "Test Entity",
  LEGAL_ADDRESS: "Test Address",
  CONTACT_EMAIL: "test@example.test",
};
