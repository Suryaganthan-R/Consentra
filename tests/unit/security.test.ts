import { describe, expect, it } from "vitest";
import { parseEnv } from "@/env";
import { canChangeRole, can } from "@/lib/roles";
import { safePath } from "@/lib/safe-path";
import { contentSecurityPolicy } from "@/lib/security-headers";
import { scrubEvent } from "@/lib/sentry-scrub";
import { createOrgSchema, inviteSchema, slugify } from "@/lib/validation";
import { checkRateLimit, LIMITS } from "@/server/rate-limit";
import { requestMeta } from "@/server/request-context";
import { createInviteToken, isSignedToken } from "@/server/services/invitations";

const base = {
  APP_URL: "http://localhost:3000",
  DATABASE_URL: "postgresql://u:p@localhost:5432/db",
  BETTER_AUTH_SECRET: "x".repeat(32),
};

describe("environment validation", () => {
  it("accepts a minimal development setup", () => {
    expect(parseEnv(base).APP_ENV).toBe("development");
  });
  it("rejects a short secret and half-configured pairs", () => {
    expect(() => parseEnv({ ...base, BETTER_AUTH_SECRET: "short" })).toThrow();
    expect(() => parseEnv({ ...base, GOOGLE_CLIENT_ID: "id" })).toThrow(/GOOGLE_CLIENT_SECRET/);
  });
  it("requires every service on a Vercel production deployment", () => {
    expect(() => parseEnv({ ...base, VERCEL_ENV: "production" })).toThrow(/UPSTASH/);
  });
});

describe("safePath", () => {
  it("allows same-site paths only", () => {
    expect(safePath("/o/acme?tab=1")).toBe("/o/acme?tab=1");
    for (const bad of ["https://evil.test", "//evil.test", "/\\evil.test", "/\t/evil", "", null]) {
      expect(safePath(bad)).toBe("/app");
    }
  });
});

describe("validation", () => {
  it("normalizes invited email addresses and refuses the owner role", () => {
    expect(inviteSchema.parse({ email: " A@B.co ", role: "admin" }).email).toBe("a@b.co");
    expect(inviteSchema.safeParse({ email: "a@b.co", role: "owner" }).success).toBe(false);
  });
  it("refuses non-http websites", () => {
    const org = { name: "Acme", slug: "acme", industry: "SaaS", size: "1-10" };
    expect(createOrgSchema.safeParse({ ...org, website: "" }).success).toBe(true);
    expect(createOrgSchema.safeParse({ ...org, website: "javascript:alert(1)" }).success).toBe(
      false,
    );
  });
  it("builds slugs", () => {
    expect(slugify("  Acme Labs (India)! ")).toBe("acme-labs-india");
  });
});

describe("roles", () => {
  it("limits what admins and lower roles can do", () => {
    expect(can("viewer", "members:invite")).toBe(false);
    expect(can("member", "org:update")).toBe(false);
    expect(canChangeRole("admin", "member", "admin")).toBe(true);
    expect(canChangeRole("admin", "owner", "member")).toBe(false);
    expect(canChangeRole("admin", "member", "owner")).toBe(false);
    expect(canChangeRole("member", "viewer", "member")).toBe(false);
  });
});

describe("invitation tokens", () => {
  it("accepts only tokens we signed", () => {
    const token = createInviteToken();
    expect(isSignedToken(token)).toBe(true);
    expect(isSignedToken(`${token}x`)).toBe(false);
    expect(isSignedToken(`x${token}`)).toBe(false);
    expect(isSignedToken(`${token}.extra`)).toBe(false);
    expect(isSignedToken("nonsense")).toBe(false);
  });
});

describe("rate limiting and request details", () => {
  it("blocks after the limit, per key", async () => {
    for (let i = 0; i < LIMITS.createOrg.max; i++) {
      expect(await checkRateLimit("createOrg", "a")).toBe(true);
    }
    expect(await checkRateLimit("createOrg", "a")).toBe(false);
    expect(await checkRateLimit("createOrg", "b")).toBe(true);
  });
  it("reads the client address", () => {
    expect(requestMeta(new Headers({ "x-forwarded-for": "1.2.3.4, 5.6.7.8" })).ip).toBe("1.2.3.4");
    expect(requestMeta(new Headers()).ip).toBeNull();
  });
});

describe("headers and error reporting", () => {
  it("builds a nonce-based policy without eval in production", () => {
    const csp = contentSecurityPolicy("abc", { dev: false, https: true });
    expect(csp).toContain("'nonce-abc'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).not.toContain("unsafe-eval");
  });
  it("removes personal data and invitation tokens", () => {
    const scrubbed = scrubEvent({
      type: undefined,
      user: { email: "a@b.co" },
      message: "failed for a@b.co at /invite/secret.sig",
      request: { url: "https://x.test/invite/secret.sig?a=1", cookies: { s: "1" } },
    });
    const text = JSON.stringify(scrubbed);
    expect(text).not.toContain("a@b.co");
    expect(text).not.toContain("secret.sig");
    expect(scrubbed.request?.cookies).toBeUndefined();
  });
});
