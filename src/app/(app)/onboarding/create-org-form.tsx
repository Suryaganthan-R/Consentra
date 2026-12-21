"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import type { z } from "zod";
import { createOrganizationAction } from "@/app/_actions/org";
import { showFailure } from "@/components/app/form-utils";
import { Button } from "@/components/ui/button";
import { SelectField, TextField } from "@/components/ui/field";
import { createOrgSchema, INDUSTRIES, ORG_SIZES, slugify } from "@/lib/validation";

type Values = z.input<typeof createOrgSchema>;

export function CreateOrgForm() {
  const router = useRouter();
  const { register, handleSubmit, setValue, setError, formState } = useForm<Values>({
    resolver: zodResolver(createOrgSchema),
    defaultValues: { name: "", slug: "", website: "" },
  });
  const { errors, isSubmitting, dirtyFields } = formState;

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={handleSubmit(async (values) => {
        const result = await createOrganizationAction(values);
        if (!result.ok) return showFailure(result, setError);
        router.push(`/o/${result.data.slug}`);
      })}
    >
      <TextField
        label="Organization name"
        autoComplete="organization"
        error={errors.name?.message}
        {...register("name", {
          onChange: (event) => {
            if (!dirtyFields.slug) setValue("slug", slugify(event.target.value));
          },
        })}
      />
      <TextField
        label="Web address"
        hint="Used in your public links. It cannot be changed later."
        error={errors.slug?.message}
        {...register("slug")}
      />
      <TextField
        label="Website (optional)"
        type="url"
        error={errors.website?.message}
        {...register("website")}
      />
      <SelectField
        label="Industry"
        defaultValue=""
        error={errors.industry?.message}
        {...register("industry")}
      >
        <option value="" disabled>
          Choose…
        </option>
        {INDUSTRIES.map((v) => (
          <option key={v}>{v}</option>
        ))}
      </SelectField>
      <SelectField
        label="Team size"
        defaultValue=""
        error={errors.size?.message}
        {...register("size")}
      >
        <option value="" disabled>
          Choose…
        </option>
        {ORG_SIZES.map((v) => (
          <option key={v} value={v}>
            {v} people
          </option>
        ))}
      </SelectField>
      <Button type="submit" size="lg" disabled={isSubmitting}>
        {isSubmitting ? "Creating…" : "Create organization"}
      </Button>
    </form>
  );
}
