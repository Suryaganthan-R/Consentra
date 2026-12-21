import type { ErrorEvent } from "@sentry/nextjs";

const redact = (value: string) =>
  value
    .replace(/\/invite\/[^/?#\s"]+/g, "/invite/[redacted]")
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, "[email]");

/** Removes personal data and secrets before an error leaves our systems. */
export function scrubEvent(event: ErrorEvent): ErrorEvent {
  delete event.user;
  if (event.request) {
    delete event.request.cookies;
    delete event.request.headers;
    delete event.request.data;
    delete event.request.query_string;
    if (event.request.url) event.request.url = redact(event.request.url.split("?")[0]!);
  }
  if (event.message) event.message = redact(event.message);
  if (event.transaction) event.transaction = redact(event.transaction);
  for (const exception of event.exception?.values ?? []) {
    if (exception.value) exception.value = redact(exception.value);
  }
  // Breadcrumbs can carry URLs and form values.
  delete event.breadcrumbs;
  return event;
}

/** The SDK collects all of these by default, so each one is switched off. */
export const NO_PERSONAL_DATA = {
  userInfo: false,
  cookies: false,
  httpHeaders: false,
  httpBodies: [],
  urlQueryParams: false,
  graphQL: { document: false, variables: false },
  genAI: { inputs: false, outputs: false },
};
