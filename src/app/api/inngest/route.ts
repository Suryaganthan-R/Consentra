import { serve } from "inngest/next";
import { functions, inngest } from "@/server/jobs/inngest";

// Inngest signs its requests; the SDK rejects unsigned ones in production.
export const { GET, POST, PUT } = serve({ client: inngest, functions });
