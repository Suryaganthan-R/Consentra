import "server-only";
import { contentSchema, type AssessmentContent } from "@/lib/assessment";
import v1 from "../../../content/assessment/v1.json";

// Old versions stay here so earlier answers can always be read against the wording they saw.
const VERSIONS: Record<string, AssessmentContent> = { v1: contentSchema.parse(v1) };

export const CURRENT_VERSION = "v1";

export function assessmentContent(version: string = CURRENT_VERSION): AssessmentContent {
  const content = VERSIONS[version];
  if (!content) throw new Error(`Unknown assessment content version ${version}`);
  return content;
}
