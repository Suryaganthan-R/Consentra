import "server-only";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import type { Permission } from "@/lib/roles";
import { findTenantBySlug, assertCan } from "@/server/tenancy";
import { auth } from "./auth";

export const getSession = cache(async () => auth.api.getSession({ headers: await headers() }));

export async function requireUser(returnTo = "/app") {
  const session = await getSession();
  if (!session) redirect(`/sign-in?next=${encodeURIComponent(returnTo)}`);
  return session.user;
}

/** For pages and layouts under /o/[orgSlug]. */
export const requireTenantPage = cache(async (slug: string, permission?: Permission) => {
  const user = await requireUser(`/o/${slug}`);
  const tenant = await findTenantBySlug(user.id, slug);
  if (!tenant) notFound();
  if (permission) assertCan(tenant.ctx, permission);
  return { user, ...tenant };
});
