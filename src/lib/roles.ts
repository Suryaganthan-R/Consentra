export const ROLES = ["owner", "admin", "member", "viewer"] as const;
export type Role = (typeof ROLES)[number];

export const INVITABLE_ROLES = ["admin", "member", "viewer"] as const;
export type InvitableRole = (typeof INVITABLE_ROLES)[number];

export const ROLE_LABELS: Record<Role, string> = {
  owner: "Owner",
  admin: "Admin",
  member: "Member",
  viewer: "Viewer",
};

const PERMISSIONS = {
  "org:update": ["owner", "admin"],
  "members:read": ["owner", "admin", "member", "viewer"],
  "members:invite": ["owner", "admin"],
  "members:manage": ["owner", "admin"],
  "assessment:answer": ["owner", "admin", "member"],
  "tasks:write": ["owner", "admin", "member"],
} as const satisfies Record<string, readonly Role[]>;

export type Permission = keyof typeof PERMISSIONS;

export function can(role: Role, permission: Permission): boolean {
  return (PERMISSIONS[permission] as readonly Role[]).includes(role);
}

/** Owners manage everyone. Admins cannot touch owners or grant ownership. */
export function canChangeRole(actor: Role, from: Role, to: Role | null): boolean {
  if (actor === "owner") return true;
  if (actor !== "admin") return false;
  return from !== "owner" && to !== "owner";
}
