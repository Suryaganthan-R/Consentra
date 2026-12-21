import { Check, Circle } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Card, PageHeader } from "@/components/ui/card";
import { can } from "@/lib/roles";
import { requireTenantPage } from "@/server/auth/session";
import { getSetupProgress } from "@/server/services/organizations";

export const metadata: Metadata = { title: "Dashboard" };

export default async function Dashboard({ params }: { params: Promise<{ orgSlug: string }> }) {
  const { orgSlug } = await params;
  const { ctx, organization } = await requireTenantPage(orgSlug);
  const progress = await getSetupProgress(ctx);
  const settings = `/o/${orgSlug}/settings`;
  const profile = can(ctx.role, "org:update") ? settings : null;
  const team = can(ctx.role, "members:invite") ? `${settings}/team` : null;

  const steps = [
    { done: true, title: "Create your organization", href: null },
    { done: progress.hasWebsite, title: "Add your website", href: profile },
    { done: progress.hasBrandColor, title: "Choose your brand colour", href: profile },
    { done: progress.hasTeammate, title: "Invite a teammate", href: team },
  ];
  const completed = steps.filter((s) => s.done).length;

  return (
    <>
      <PageHeader title="Dashboard" description={organization.name} />
      <Card aria-labelledby="setup">
        <h2 id="setup" className="font-semibold">
          Get set up
        </h2>
        <p className="mt-1 text-sm text-muted">
          <span className="font-mono">{completed}</span> of{" "}
          <span className="font-mono">{steps.length}</span> steps done
        </p>
        <ul className="mt-4 divide-y divide-line">
          {steps.map((step) => (
            <li key={step.title} className="flex items-center gap-3 py-3 text-sm">
              {step.done ? (
                <Check aria-hidden className="size-4 text-success" />
              ) : (
                <Circle aria-hidden className="size-4 text-muted" />
              )}
              <span className={step.done ? "text-muted line-through" : ""}>{step.title}</span>
              <span className="sr-only">{step.done ? "(done)" : "(to do)"}</span>
              {!step.done && step.href ? (
                <Link href={step.href} className="link ml-auto text-accent-text">
                  Start<span className="sr-only">: {step.title}</span>
                </Link>
              ) : null}
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}
