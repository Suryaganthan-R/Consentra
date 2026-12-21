import Link from "next/link";
import type { ReactNode } from "react";
import { MarketingHeader } from "@/components/marketing/shell";
import { SmoothScroll } from "@/components/motion/scroll";
import { legalDetails } from "@/server/legal";

export default function MarketingLayout({ children }: { children: ReactNode }) {
  const legal = legalDetails();
  return (
    <div className="dark grain min-h-dvh overflow-x-clip bg-bg text-fg [color-scheme:dark]">
      <SmoothScroll />
      <a href="#main" className="sr-only focus:not-sr-only focus:block focus:p-3">
        Skip to content
      </a>
      <MarketingHeader />
      <main id="main">{children}</main>
      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-300 flex-col gap-3 px-4 py-10 text-sm text-muted">
          <nav aria-label="Footer" className="flex flex-wrap gap-4">
            <Link href="/pricing" className="link">
              Pricing
            </Link>
            <Link href="/security" className="link">
              Security
            </Link>
            {legal ? (
              <>
                <Link href="/privacy" className="link">
                  Privacy policy
                </Link>
                <Link href="/terms" className="link">
                  Terms
                </Link>
              </>
            ) : null}
          </nav>
          <p>
            Consentra helps you work towards compliance with the Digital Personal Data Protection
            Act, 2023. It is not legal advice and does not certify compliance.
          </p>
          {legal ? <p>{legal.name}</p> : null}
        </div>
      </footer>
    </div>
  );
}
