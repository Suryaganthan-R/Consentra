"use server";

import { createElement } from "react";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { InvitationEmail } from "@/emails/invitation";
import { env } from "@/env";
import { ROLE_LABELS } from "@/lib/roles";
import { ok } from "@/lib/result";
import { createOrgSchema, inviteSchema, roleChangeSchema, updateOrgSchema } from "@/lib/validation";
import { runAction } from "@/server/action";
import { sendEmail } from "@/server/email/send";
import {
  acceptInvitation,
  createInvitation,
  INVITE_TTL_DAYS,
  revokeInvitation,
} from "@/server/services/invitations";
import { changeMemberRole, removeMember } from "@/server/services/members";
import { createOrganization, updateOrganization } from "@/server/services/organizations";
import { requireTenantBySlug } from "@/server/tenancy";

// The slug only selects which organization to look up; membership is checked on every call.
const slug = z.string().max(40);
const refresh = (orgSlug: string) => revalidatePath(`/o/${orgSlug}`, "layout");

export async function createOrganizationAction(input: unknown) {
  return runAction({ schema: createOrgSchema, limit: "createOrg" }, input, (data, user, meta) =>
    createOrganization(user.id, data, meta),
  );
}

export async function updateOrganizationAction(orgSlug: string, input: unknown) {
  return runAction({ schema: updateOrgSchema }, input, async (data, user, meta) => {
    const { ctx } = await requireTenantBySlug(user.id, slug.parse(orgSlug));
    const result = await updateOrganization(ctx, data, meta);
    if (result.ok) refresh(orgSlug);
    return result;
  });
}

export async function inviteMemberAction(orgSlug: string, input: unknown) {
  return runAction({ schema: inviteSchema, limit: "invite" }, input, async (data, user, meta) => {
    const { ctx } = await requireTenantBySlug(user.id, slug.parse(orgSlug));
    const result = await createInvitation(ctx, data, meta);
    if (!result.ok) return result;

    const url = `${env.APP_URL}/invite/${result.data.token}`;
    const emailed = await sendEmail({
      to: data.email,
      subject: `Join ${result.data.organizationName} on Consentra`,
      react: createElement(InvitationEmail, {
        organizationName: result.data.organizationName,
        inviterName: user.name,
        roleLabel: ROLE_LABELS[data.role],
        url,
        expiresInDays: INVITE_TTL_DAYS,
      }),
    });
    refresh(orgSlug);
    return ok({ url, emailed });
  });
}

export async function revokeInvitationAction(orgSlug: string, invitationId: string) {
  return runAction({ schema: z.uuid() }, invitationId, async (id, user, meta) => {
    const { ctx } = await requireTenantBySlug(user.id, slug.parse(orgSlug));
    const result = await revokeInvitation(ctx, id, meta);
    if (result.ok) refresh(orgSlug);
    return result;
  });
}

export async function changeRoleAction(orgSlug: string, input: unknown) {
  return runAction({ schema: roleChangeSchema }, input, async (data, user, meta) => {
    const { ctx } = await requireTenantBySlug(user.id, slug.parse(orgSlug));
    const result = await changeMemberRole(ctx, data.membershipId, data.role, meta);
    if (result.ok) refresh(orgSlug);
    return result;
  });
}

export async function removeMemberAction(orgSlug: string, membershipId: string) {
  return runAction({ schema: z.uuid() }, membershipId, async (id, user, meta) => {
    const { ctx } = await requireTenantBySlug(user.id, slug.parse(orgSlug));
    const result = await removeMember(ctx, id, meta);
    if (result.ok) refresh(orgSlug);
    return result;
  });
}

export async function acceptInvitationAction(token: string) {
  return runAction({ schema: z.string().max(200) }, token, (value, user, meta) =>
    acceptInvitation(user, value, meta),
  );
}
