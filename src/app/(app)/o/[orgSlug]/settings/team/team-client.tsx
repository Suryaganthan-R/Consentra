"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import type { z } from "zod";
import {
  changeRoleAction,
  inviteMemberAction,
  removeMemberAction,
  revokeInvitationAction,
} from "@/app/_actions/org";
import { showFailure } from "@/components/app/form-utils";
import { Button } from "@/components/ui/button";
import { SelectField, TextField } from "@/components/ui/field";
import type { Result } from "@/lib/result";
import { canChangeRole, INVITABLE_ROLES, ROLE_LABELS, ROLES, type Role } from "@/lib/roles";
import { inviteSchema } from "@/lib/validation";

type InviteValues = z.input<typeof inviteSchema>;

export function InviteForm({ slug, emailEnabled }: { slug: string; emailEnabled: boolean }) {
  const [link, setLink] = useState<{ url: string; emailed: boolean; email: string } | null>(null);
  const { register, handleSubmit, setError, reset, formState } = useForm<InviteValues>({
    resolver: zodResolver(inviteSchema),
    defaultValues: { email: "", role: "member" },
  });
  const { errors, isSubmitting } = formState;

  return (
    <>
      <form
        noValidate
        className="flex flex-col gap-3 sm:flex-row sm:items-start"
        onSubmit={handleSubmit(async (values) => {
          const result = await inviteMemberAction(slug, values);
          if (!result.ok) return showFailure(result, setError);
          setLink({ ...result.data, email: values.email });
          toast.success(result.data.emailed ? "Invitation emailed" : "Invitation created");
          reset();
        })}
      >
        <TextField
          label="Email"
          type="email"
          className="flex-1"
          error={errors.email?.message}
          {...register("email")}
        />
        <SelectField label="Role" className="sm:w-40" {...register("role")}>
          {INVITABLE_ROLES.map((role) => (
            <option key={role} value={role}>
              {ROLE_LABELS[role]}
            </option>
          ))}
        </SelectField>
        <Button type="submit" size="lg" disabled={isSubmitting}>
          {isSubmitting ? "Sending…" : "Invite"}
        </Button>
      </form>
      {!emailEnabled ? (
        <p className="mt-3 text-xs text-muted">
          Email sending is not set up, so share the invitation link yourself.
        </p>
      ) : null}
      {link ? (
        <div role="status" className="mt-4 rounded-control bg-raised p-3 text-sm">
          <p>
            {link.emailed
              ? `We emailed ${link.email}. You can also share this link:`
              : `Send this link to ${link.email}. No email was sent.`}
          </p>
          <code data-testid="invite-link" className="mt-2 block font-mono text-xs break-all">
            {link.url}
          </code>
          <p className="mt-2 text-xs text-muted">It is shown only once.</p>
          <Button
            variant="secondary"
            size="sm"
            className="mt-2"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(link.url);
                toast.success("Link copied");
              } catch {
                toast.error("Could not copy. Select the link and copy it.");
              }
            }}
          >
            Copy link
          </Button>
        </div>
      ) : null}
    </>
  );
}

function useMutation() {
  const [pending, start] = useTransition();
  const run = (action: () => Promise<Result<unknown>>, success: string, after?: () => void) =>
    start(async () => {
      const result = await action();
      if (!result.ok) return void toast.error(result.message);
      toast.success(success);
      after?.();
    });
  return { pending, run };
}

const rowMotion = {
  layout: true,
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  exit: { opacity: 0 },
};

type Member = { membershipId: string; name: string; email: string; role: Role };

export function MemberList({
  slug,
  members,
  actorRole,
  actorMembershipId,
}: {
  slug: string;
  members: Member[];
  actorRole: Role;
  actorMembershipId: string;
}) {
  const router = useRouter();
  const { pending, run } = useMutation();
  const manages = actorRole === "owner" || actorRole === "admin";

  return (
    <ul className="divide-y divide-line">
      <AnimatePresence initial={false}>
        {members.map((member) => {
          const self = member.membershipId === actorMembershipId;
          const editable = manages && canChangeRole(actorRole, member.role, member.role);
          return (
            <motion.li
              key={member.membershipId}
              {...rowMotion}
              className="flex flex-wrap items-center gap-3 py-3"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">
                  {member.name} {self ? <span className="text-muted">(you)</span> : null}
                </p>
                <p className="truncate text-xs text-muted">{member.email}</p>
              </div>
              {editable ? (
                <select
                  aria-label={`Role for ${member.name}`}
                  className="h-8 rounded-control border border-line-strong bg-surface px-2 text-sm"
                  value={member.role}
                  disabled={pending}
                  onChange={(event) => {
                    const role = event.target.value;
                    run(
                      () => changeRoleAction(slug, { membershipId: member.membershipId, role }),
                      "Role updated",
                    );
                  }}
                >
                  {ROLES.filter((r) => canChangeRole(actorRole, member.role, r)).map((r) => (
                    <option key={r} value={r}>
                      {ROLE_LABELS[r]}
                    </option>
                  ))}
                </select>
              ) : (
                <span className="text-sm text-muted">{ROLE_LABELS[member.role]}</span>
              )}
              {self || editable ? (
                <Button
                  variant="danger"
                  size="sm"
                  disabled={pending}
                  onClick={() => {
                    const question = self
                      ? "Leave this organization?"
                      : `Remove ${member.name} from this organization?`;
                    if (!window.confirm(question)) return;
                    run(
                      () => removeMemberAction(slug, member.membershipId),
                      self ? "You left the organization" : "Member removed",
                      self ? () => router.replace("/app") : undefined,
                    );
                  }}
                >
                  {self ? "Leave" : "Remove"}
                </Button>
              ) : null}
            </motion.li>
          );
        })}
      </AnimatePresence>
    </ul>
  );
}

export function PendingList({
  slug,
  invitations,
}: {
  slug: string;
  invitations: { id: string; email: string; role: Role; expires: string; expired: boolean }[];
}) {
  const { pending, run } = useMutation();
  return (
    <ul className="divide-y divide-line">
      <AnimatePresence initial={false}>
        {invitations.map((invite) => (
          <motion.li
            key={invite.id}
            {...rowMotion}
            className="flex flex-wrap items-center gap-3 py-3"
          >
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{invite.email}</p>
              <p className="text-xs text-muted">
                {ROLE_LABELS[invite.role]} · {invite.expired ? "Expired" : "Expires"}{" "}
                {invite.expires}
              </p>
            </div>
            <Button
              variant="secondary"
              size="sm"
              disabled={pending}
              onClick={() =>
                run(() => revokeInvitationAction(slug, invite.id), "Invitation revoked")
              }
            >
              Revoke<span className="sr-only"> invitation for {invite.email}</span>
            </Button>
          </motion.li>
        ))}
      </AnimatePresence>
    </ul>
  );
}
