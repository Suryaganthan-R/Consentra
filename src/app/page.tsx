import { redirect } from "next/navigation";

// The public website is built in Phase 1.
export default function Home() {
  redirect("/app");
}
