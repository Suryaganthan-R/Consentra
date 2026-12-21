import Link from "next/link";

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center p-6 text-center">
      <div>
        <h1 className="text-2xl font-semibold">Page not found</h1>
        <p className="mt-2 text-sm text-muted">
          It does not exist, or you do not have access to it.
        </p>
        <Link href="/app" className="link mt-4 inline-block text-sm text-accent-text">
          Go to your dashboard
        </Link>
      </div>
    </main>
  );
}
