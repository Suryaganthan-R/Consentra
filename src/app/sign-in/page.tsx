import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { safePath } from "@/lib/safe-path";
import { googleEnabled } from "@/server/auth/auth";
import { getSession } from "@/server/auth/session";
import { GoogleSignIn } from "./google-sign-in";

export const metadata: Metadata = { title: "Sign in" };

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const { next, error } = await searchParams;
  const destination = safePath(next);
  if (await getSession()) redirect(destination);

  return (
    <main className="grid min-h-dvh place-items-center p-6">
      <div className="page-enter w-full max-w-sm text-center">
        <h1 className="text-4xl">
          Sign in to <em className="font-display text-accent-text">Consentra</em>
        </h1>
        <p className="mt-3 text-sm text-muted">
          Tools that help you comply with the DPDP Act, 2023. They are not legal advice.
        </p>
        {error ? (
          <p role="alert" className="mt-4 text-sm text-danger">
            Sign-in did not complete. Please try again.
          </p>
        ) : null}
        <div className="mt-8">
          {googleEnabled ? (
            <GoogleSignIn next={destination} />
          ) : (
            <p role="status" className="rounded-card border border-line p-4 text-sm text-muted">
              Sign-in is not configured on this server yet. Set the Google OAuth variables and
              restart.
            </p>
          )}
        </div>
      </div>
    </main>
  );
}
