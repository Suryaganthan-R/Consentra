/** Only same-site paths are allowed as a post-sign-in destination. */
export function safePath(value: unknown, fallback = "/app"): string {
  if (typeof value !== "string" || !value.startsWith("/")) return fallback;
  // Browsers treat "//host" and "/\host" as other sites, and ignore tabs and newlines.
  if (value.startsWith("//") || /[\\\u0000-\u001f]/.test(value)) return fallback;
  return value;
}
