import type { Metadata } from "next";
import { requireUser } from "@/server/auth/session";
import { CreateOrgForm } from "./create-org-form";

export const metadata: Metadata = { title: "Create your organization" };

export default async function OnboardingPage() {
  await requireUser("/onboarding");
  return (
    <main className="mx-auto max-w-lg px-6 py-12">
      <div className="page-enter">
        <h1 className="text-2xl font-semibold">Create your organization</h1>
        <p className="mt-1 mb-8 text-sm text-muted">
          Joining an existing one? Open the invitation link you were sent instead.
        </p>
        <CreateOrgForm />
      </div>
    </main>
  );
}
