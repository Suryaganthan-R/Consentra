import { notFound } from "next/navigation";
import policies from "../../../content/legal/policies-v1.json";
import { legalDetails } from "@/server/legal";

export function Policy({ kind }: { kind: "privacy" | "terms" }) {
  const legal = legalDetails();
  if (!legal) notFound();
  const policy = policies[kind];
  const fill = (text: string) =>
    text.replace(/\{(name|address|email)\}/g, (_, key: keyof typeof legal) => legal[key]);
  return (
    <article className="mx-auto max-w-200 px-4 py-20">
      <h1 className="text-4xl font-semibold tracking-[-0.03em]">{policy.title}</h1>
      <p className="mt-2 text-sm text-muted">Last updated {policies.updated}</p>
      {policy.sections.map((s) => (
        <section key={s.heading} className="mt-8">
          <h2 className="font-semibold">{s.heading}</h2>
          <p className="mt-2 text-sm text-muted">{fill(s.body)}</p>
        </section>
      ))}
    </article>
  );
}
