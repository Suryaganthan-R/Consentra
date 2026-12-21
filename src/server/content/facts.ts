import "server-only";
import { z } from "zod";
import raw from "../../../content/legal/facts-v1.json";

const fact = z.object({
  id: z.string(),
  value: z.union([z.string(), z.number()]),
  prefix: z.string().default(""),
  suffix: z.string().default(""),
  label: z.string(),
  detail: z.string(),
  source: z.string().min(1),
  needsLegalReview: z.boolean(),
});

export const facts = z.object({ facts: z.array(fact) }).parse(raw).facts;
