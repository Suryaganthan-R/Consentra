"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * Starts tilted and small, then flattens into full view as the page scrolls.
 * GSAP is imported on demand so it never reaches the app bundle.
 */
export function ZoomOnScroll({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let revert: (() => void) | undefined;
    let cancelled = false;

    void Promise.all([import("gsap"), import("gsap/ScrollTrigger")]).then(
      ([{ gsap }, { ScrollTrigger }]) => {
        if (cancelled) return;
        gsap.registerPlugin(ScrollTrigger);
        const context = gsap.context(() => {
          gsap.fromTo(
            element,
            { rotateX: 18, scale: 0.88, transformPerspective: 1200 },
            {
              rotateX: 0,
              scale: 1,
              ease: "none",
              scrollTrigger: { trigger: element, start: "top 90%", end: "top 25%", scrub: true },
            },
          );
        });
        revert = () => context.revert();
      },
    );

    return () => {
      cancelled = true;
      revert?.();
    };
  }, []);

  return <div ref={ref}>{children}</div>;
}
