import type { Metadata } from "next";
import { legalDetails } from "@/server/legal";

export const metadata: Metadata = { title: "Security" };

// Only statements the code backs up. Add hosting claims once the service is deployed.
const PRACTICES = [
  ["Sign-in", "Sign-in is through Google only, so we hold no passwords."],
  [
    "Separation between organizations",
    "The server checks your membership and scopes each query of customer data to your organization. Automated tests try to cross that line.",
  ],
  [
    "Audit trail",
    "Important actions are recorded with who, what and when. The database refuses to change or delete those records.",
  ],
  [
    "Input and abuse",
    "Input is validated on the server. Sign-in and changes in the app are rate-limited.",
  ],
  [
    "Browser protections",
    "Pages are served with a Content Security Policy, strict transport security and protection against framing.",
  ],
  ["Secrets", "Invitation links are stored only as hashes. Google tokens are encrypted."],
  ["Tracking", "This site runs no analytics or advertising trackers."],
  ["Certifications", "We do not hold any security certification."],
] as const;

export default function SecurityPage() {
  const legal = legalDetails();
  return (
    <div className="mx-auto max-w-200 px-4 py-20">
      <h1 className="text-4xl font-semibold tracking-[-0.03em]">Security</h1>
      <p className="mt-4 text-muted">What we do today, stated plainly.</p>
      <dl className="mt-10 divide-y divide-line">
        {PRACTICES.map(([title, text]) => (
          <div key={title} className="py-5">
            <dt className="font-semibold">{title}</dt>
            <dd className="mt-1 text-sm text-muted">{text}</dd>
          </div>
        ))}
      </dl>
      {legal ? (
        <p className="mt-8 text-sm">
          Found a problem? Write to{" "}
          <a className="link text-accent-text" href={`mailto:${legal.email}`}>
            {legal.email}
          </a>
          .
        </p>
      ) : null}
    </div>
  );
}
