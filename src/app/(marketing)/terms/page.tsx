import type { Metadata } from "next";
import { Policy } from "@/components/marketing/policy";

export const metadata: Metadata = { title: "Terms of service" };

export default function Page() {
  return <Policy kind="terms" />;
}
