"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * On wide screens the section pins and each step scales past the reader while the next one
 * emerges from behind it. Otherwise, and with reduced motion, the steps are a plain list.
 */
export function ZoomSteps({ steps }: { steps: ReactNode[] }) {
  const ref = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const list = ref.current;
    if (!list) return;
    let revert: (() => void) | undefined;
    let cancelled = false;

    void Promise.all([import("gsap"), import("gsap/ScrollTrigger")]).then(
      ([{ gsap }, { ScrollTrigger }]) => {
        if (cancelled) return;
        gsap.registerPlugin(ScrollTrigger);
        const media = gsap.matchMedia();
        media.add("(min-width: 768px) and (prefers-reduced-motion: no-preference)", () => {
          const items = gsap.utils.toArray<HTMLElement>(":scope > li", list);
          list.dataset.pinned = "true";
          gsap.set(items.slice(1), { opacity: 0, scale: 0.7 });
          const timeline = gsap.timeline({
            scrollTrigger: {
              trigger: list,
              start: "top 20%",
              end: `+=${items.length * 500}`,
              pin: true,
              scrub: true,
            },
          });
          items.slice(1).forEach((item, index) => {
            timeline
              .to(items[index]!, { opacity: 0, scale: 1.12, duration: 1 }, index * 1.5)
              .to(item, { opacity: 1, scale: 1, duration: 1 }, index * 1.5 + 0.3);
          });
          return () => {
            delete list.dataset.pinned;
          };
        });
        revert = () => media.revert();
      },
    );

    return () => {
      cancelled = true;
      revert?.();
    };
  }, []);

  return (
    <ol
      ref={ref}
      className="group grid gap-4 data-[pinned=true]:h-80 data-[pinned=true]:*:[grid-area:1/1]"
    >
      {steps.map((step, index) => (
        <li key={index} className="rounded-card border border-line bg-surface p-8">
          {step}
        </li>
      ))}
    </ol>
  );
}
