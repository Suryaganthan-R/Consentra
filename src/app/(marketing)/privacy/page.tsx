import type { Metadata } from "next";
import { Policy } from "@/components/marketing/policy";

export const metadata: Metadata = { title: "Privacy policy" };

export default function Page() {
  return <Policy kind="privacy" />;
}
