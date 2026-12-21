import type { Metadata } from "next";
import { Card, PageHeader } from "@/components/ui/card";
import { can } from "@/lib/roles";
import { requireTenantPage } from "@/server/auth/session";
import { OrgSettingsForm } from "./org-settings-form";

export const metadata: Metadata = { title: "Organization settings" };

export default async function SettingsPage({ params }: { params: Promise<{ orgSlug: string }> }) {
  const { orgSlug } = await params;
  const { ctx, organization } = await requireTenantPage(orgSlug);
  const editable = can(ctx.role, "org:update");

  return (
    <>
      <PageHeader
        title="Organization"
        description={
          editable ? "Your profile and branding." : "Only owners and admins can edit this."
        }
      />
      <Card>
        <OrgSettingsForm
          slug={orgSlug}
          editable={editable}
          defaults={{
            name: organization.name,
            website: organization.website ?? "",
            industry: organization.industry,
            size: organization.size,
            brandColor: organization.brandColor ?? "",
            timezone: organization.timezone,
          }}
        />
      </Card>
    </>
  );
}
