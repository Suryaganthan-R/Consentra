/** Calendar date (YYYY-MM-DD) in a timezone. */
export function today(timeZone: string, now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone }).format(now);
}

export function daysBetween(from: string, to: string) {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
}

export function formatDate(value: string | Date, timeZone = "Asia/Kolkata") {
  // A plain date has no time of day, so it must not be shifted by a timezone.
  const zone = typeof value === "string" ? "UTC" : timeZone;
  return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: zone }).format(
    typeof value === "string" ? new Date(value) : value,
  );
}
