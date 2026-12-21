import type { Metadata } from "next";
import { Plans } from "@/components/marketing/plans";
import { PrimaryCta } from "@/components/marketing/shell";

export const metadata: Metadata = { title: "Pricing" };

export default function PricingPage() {
  return (
    <div className="mx-auto max-w-300 px-4 py-20">
      <h1 className="text-4xl font-semibold tracking-[-0.03em]">Pricing</h1>
      <p className="mt-4 mb-10 max-w-xl text-muted">
        The Free plan is available today. Paid plans are not on sale yet, and what they list is what
        we plan to build.
      </p>
      <Plans />
      <div className="mt-12">
        <PrimaryCta />
      </div>
    </div>
  );
}
