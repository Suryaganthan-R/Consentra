"use client";

import { animate, motion, useReducedMotion } from "motion/react";
import { useEffect, useRef } from "react";

const RADIUS = 52;

/** Radial 0-100 gauge that fills and counts up on load. */
export function ScoreGauge({ score }: { score: number }) {
  const reduced = useReducedMotion();
  const label = useRef<SVGTextElement>(null);

  useEffect(() => {
    if (reduced) return;
    const controls = animate(0, score, {
      duration: 0.9,
      ease: "easeOut",
      onUpdate: (value) => {
        if (label.current) label.current.textContent = String(Math.round(value));
      },
    });
    return () => controls.stop();
  }, [score, reduced]);

  return (
    <svg
      viewBox="0 0 120 120"
      className="size-40"
      role="img"
      aria-label={`Readiness score ${score} out of 100`}
    >
      <circle cx="60" cy="60" r={RADIUS} fill="none" stroke="var(--raised)" strokeWidth="10" />
      <motion.circle
        cx="60"
        cy="60"
        r={RADIUS}
        fill="none"
        stroke="var(--accent)"
        strokeWidth="10"
        strokeLinecap="round"
        transform="rotate(-90 60 60)"
        initial={reduced ? false : { pathLength: 0 }}
        animate={{ pathLength: score / 100 }}
        transition={{ duration: 0.9, ease: "easeOut" }}
        opacity={score === 0 ? 0 : 1}
      />
      <text ref={label} x="60" y="62" textAnchor="middle" className="fill-fg font-mono text-[28px]">
        {score}
      </text>
      <text x="60" y="80" textAnchor="middle" className="fill-muted text-[10px]">
        out of 100
      </text>
    </svg>
  );
}

export function TopicBars({ rows }: { rows: { title: string; score: number }[] }) {
  return (
    <ul className="flex flex-col gap-3">
      {rows.map((row) => (
        <li key={row.title} className="text-sm">
          <div className="mb-1 flex justify-between">
            <span>{row.title}</span>
            <span className="font-mono">{row.score}</span>
          </div>
          <div aria-hidden className="h-2 overflow-hidden rounded-full bg-raised">
            <div
              className="h-full origin-left rounded-full bg-accent"
              style={{ transform: `scaleX(${row.score / 100})` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
