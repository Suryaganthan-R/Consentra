import type { ReactNode } from "react";
import { AppShell } from "@/components/app/app-shell";
import { requireTenantPage } from "@/server/auth/session";
import { listOrganizationsForUser } from "@/server/services/organizations";

export default async function OrgLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ orgSlug: string }>;
}) {
  const { orgSlug } = await params;
  const { user, organization } = await requireTenantPage(orgSlug);
  const organizations = await listOrganizationsForUser(user.id);
  return (
    <AppShell
      user={{ name: user.name, email: user.email }}
      current={{ name: organization.name, slug: organization.slug }}
      organizations={organizations}
    >
      {children}
    </AppShell>
  );
}
