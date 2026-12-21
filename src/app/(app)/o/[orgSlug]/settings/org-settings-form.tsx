"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import type { z } from "zod";
import { updateOrganizationAction } from "@/app/_actions/org";
import { showFailure } from "@/components/app/form-utils";
import { Button } from "@/components/ui/button";
import { SelectField, TextField } from "@/components/ui/field";
import { INDUSTRIES, ORG_SIZES, TIMEZONES, updateOrgSchema } from "@/lib/validation";

type Values = z.input<typeof updateOrgSchema>;

export function OrgSettingsForm({
  slug,
  editable,
  defaults,
}: {
  slug: string;
  editable: boolean;
  defaults: Record<keyof Values, string>;
}) {
  const { register, handleSubmit, setError, formState } = useForm<Values>({
    resolver: zodResolver(updateOrgSchema),
    defaultValues: defaults as Values,
  });
  const { errors, isSubmitting } = formState;

  return (
    <form
      noValidate
      onSubmit={handleSubmit(async (values) => {
        const result = await updateOrganizationAction(slug, values);
        if (!result.ok) return showFailure(result, setError);
        toast.success("Organization saved");
      })}
    >
      <fieldset disabled={!editable} className="grid gap-4 sm:grid-cols-2">
        <TextField label="Organization name" error={errors.name?.message} {...register("name")} />
        <TextField
          label="Website"
          type="url"
          error={errors.website?.message}
          {...register("website")}
        />
        <SelectField label="Industry" error={errors.industry?.message} {...register("industry")}>
          {INDUSTRIES.map((v) => (
            <option key={v}>{v}</option>
          ))}
        </SelectField>
        <SelectField label="Team size" error={errors.size?.message} {...register("size")}>
          {ORG_SIZES.map((v) => (
            <option key={v} value={v}>
              {v} people
            </option>
          ))}
        </SelectField>
        <TextField
          label="Brand colour"
          hint="Hex value, such as #4F46E5"
          error={errors.brandColor?.message}
          {...register("brandColor")}
        />
        <SelectField label="Timezone" error={errors.timezone?.message} {...register("timezone")}>
          {TIMEZONES.map((v) => (
            <option key={v}>{v}</option>
          ))}
        </SelectField>
      </fieldset>
      {editable ? (
        <Button type="submit" className="mt-6" disabled={isSubmitting}>
          {isSubmitting ? "Saving…" : "Save changes"}
        </Button>
      ) : null}
    </form>
  );
}
