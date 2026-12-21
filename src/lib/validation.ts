import { z } from "zod";
import { INVITABLE_ROLES, ROLES } from "./roles";

export const INDUSTRIES = [
  "SaaS",
  "Fintech",
  "Healthtech",
  "Edtech",
  "E-commerce",
  "Marketplace",
  "Consumer apps",
  "Logistics",
  "IT services",
  "Other",
] as const;

export const ORG_SIZES = ["1-10", "11-50", "51-200", "201+"] as const;

export const TIMEZONES = ["Asia/Kolkata", "Asia/Dubai", "Asia/Singapore", "Europe/London", "UTC"];

const website = z
  .string()
  .trim()
  .max(200)
  .refine((v) => v === "" || /^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(v), {
    message: "Enter a full address, such as https://example.com",
  });

export const orgProfileSchema = z.object({
  name: z.string().trim().min(2, "Enter at least 2 characters").max(80),
  website,
  industry: z.enum(INDUSTRIES, { message: "Choose an industry" }),
  size: z.enum(ORG_SIZES, { message: "Choose a team size" }),
});

export const slugSchema = z
  .string()
  .trim()
  .min(3, "Use at least 3 characters")
  .max(40, "Use at most 40 characters")
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use lowercase letters, numbers and single hyphens");

export const createOrgSchema = orgProfileSchema.extend({ slug: slugSchema });

export const updateOrgSchema = orgProfileSchema.extend({
  brandColor: z.string().regex(/^(#[0-9a-fA-F]{6})?$/, "Use a hex colour such as #4F46E5"),
  timezone: z.string().refine((v) => TIMEZONES.includes(v), "Choose a timezone"),
});

export const inviteSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address").max(254)),
  role: z.enum(INVITABLE_ROLES),
});

export const roleChangeSchema = z.object({ membershipId: z.uuid(), role: z.enum(ROLES) });

export function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/, "");
}

export type CreateOrgInput = z.input<typeof createOrgSchema>;
export type UpdateOrgInput = z.input<typeof updateOrgSchema>;
export type InviteInput = z.input<typeof inviteSchema>;
