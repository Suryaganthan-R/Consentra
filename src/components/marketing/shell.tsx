"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MagneticButton } from "@/components/motion/magnetic-button";
import { ScrollProgress } from "@/components/motion/scroll";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";

const LINKS = [
  { href: "/", label: "Home" },
  { href: "/pricing", label: "Pricing" },
  { href: "/security", label: "Security" },
];

export function MarketingHeader() {
  const pathname = usePathname();
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-bg/85 backdrop-blur">
      <div className="mx-auto flex max-w-300 flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
        <Link href="/" className="font-semibold">
          Consentra
        </Link>
        <nav aria-label="Main" className="order-last w-full sm:order-none sm:w-auto">
          <ul className="flex gap-1">
            {LINKS.map((link) => {
              const active = pathname === link.href;
              return (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "relative block rounded-control px-3 py-1.5 text-sm",
                      active ? "text-fg" : "text-muted hover:text-fg",
                    )}
                  >
                    {active ? (
                      <motion.span
                        layoutId="marketing-nav"
                        className="absolute inset-0 rounded-control bg-raised"
                      />
                    ) : null}
                    <span className="relative">{link.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <Link href="/sign-in" className="link ml-auto text-sm">
          Sign in
        </Link>
        <Button asChild size="sm">
          <Link href="/app">Start free</Link>
        </Button>
      </div>
      <ScrollProgress />
    </header>
  );
}

export function PrimaryCta() {
  return (
    <MagneticButton>
      <Button asChild size="lg" className="cta-sheen">
        <Link href="/app">Start free assessment</Link>
      </Button>
    </MagneticButton>
  );
}
