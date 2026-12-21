import type { Metadata } from "next";
import { Card, PageHeader } from "@/components/ui/card";
import { can } from "@/lib/roles";
import { requireTenantPage } from "@/server/auth/session";
import { getPreferences } from "@/server/services/preferences";
import { OrgSettingsForm } from "./org-settings-form";
import { ReminderToggle } from "./reminder-toggle";

export const metadata: Metadata = { title: "Organization settings" };

export default async function SettingsPage({ params }: { params: Promise<{ orgSlug: string }> }) {
  const { orgSlug } = await params;
  const { ctx, organization } = await requireTenantPage(orgSlug);
  const editable = can(ctx.role, "org:update");
  const preferences = await getPreferences(ctx);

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
      <Card className="mt-6">
        <h2 className="mb-2 font-semibold">Your reminders</h2>
        <ReminderToggle slug={orgSlug} enabled={preferences.emailReminders} />
      </Card>
    </>
  );
}
