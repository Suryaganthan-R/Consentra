import { redirect } from "next/navigation";
import { requireUser } from "@/server/auth/session";
import { listOrganizationsForUser } from "@/server/services/organizations";

export default async function AppEntry() {
  const user = await requireUser();
  const [first] = await listOrganizationsForUser(user.id);
  redirect(first ? `/o/${first.slug}` : "/onboarding");
}
