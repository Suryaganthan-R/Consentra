import "server-only";

export type RequestMeta = { ip: string | null; userAgent: string | null };

/** On Vercel these headers are set by the platform and cannot be spoofed by the client. */
export function requestMeta(headers: Headers): RequestMeta {
  const ip = headers.get("x-real-ip") ?? headers.get("x-forwarded-for")?.split(",")[0];
  return {
    ip: ip?.trim().slice(0, 64) || null,
    userAgent: headers.get("user-agent")?.slice(0, 512) ?? null,
  };
}
