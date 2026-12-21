import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Plans } from "@/components/marketing/plans";
import { PrimaryCta } from "@/components/marketing/shell";
import { CountUp, Parallax, WordReveal, ZoomIn } from "@/components/motion/scroll";
import { TiltCard } from "@/components/motion/tilt-card";
import { ZoomOnScroll } from "@/components/motion/zoom-on-scroll";
import { ZoomSteps } from "@/components/motion/zoom-steps";
import { facts } from "@/server/content/facts";

export const metadata: Metadata = {
  title: { absolute: "Consentra: get ready for India's DPDP Act" },
};

const STEPS = [
  {
    title: "Assess",
    ready: true,
    text: "Answer questions tied to sections of the Act and rules of 2025. Get a score and a task plan for the gaps.",
  },
  {
    title: "Map",
    ready: false,
    text: "Record what personal data you hold, why, where it lives and who processes it.",
  },
  {
    title: "Consent",
    ready: false,
    text: "Publish notices and collect consent you can show later, with withdrawal as easy as giving it.",
  },
  {
    title: "Prove",
    ready: false,
    text: "Keep requests, breach records and reports in one place.",
  },
];

const SCREENS = [
  {
    src: "/product/assessment.png",
    title: "Assessment",
    text: "Every question shows the section or rule it comes from. Answers save as you go.",
  },
  {
    src: "/product/result.png",
    title: "Score and gaps",
    text: "A weighted score by topic, and each gap listed with your answer.",
  },
  {
    src: "/product/tasks.png",
    title: "Task plan",
    text: "Assign, date and discuss the work, as a list or a board, with email reminders.",
  },
];

const FAQ = [
  {
    q: "Is this legal advice?",
    a: "No. Consentra helps you organise the work of complying. Ask a lawyer about your situation.",
  },
  {
    q: "Does a high score mean we are compliant?",
    a: "No. The score only reflects your own answers. Nothing here certifies compliance.",
  },
  {
    q: "Has a lawyer reviewed the questions?",
    a: "Not yet. They are written from the text of the Act and the Rules, each one carries its source, and legal review is still pending.",
  },
  {
    q: "What can I use today?",
    a: "The readiness assessment, score, task plan and reminders. Anything marked as not yet available cannot be bought or used.",
  },
];

const section = "mx-auto max-w-300 px-4 py-20";
const heading = "text-3xl font-semibold tracking-tight sm:text-4xl";
const accent = "font-display font-normal italic text-accent-text";
const shot = "w-full rounded-card border border-line-strong";

export default function HomePage() {
  return (
    <>
      <section className="relative">
        <Parallax
          speed={0.25}
          className="pointer-events-none absolute top-0 left-1/4 size-96 rounded-full bg-accent/25 blur-3xl"
        />
        <div className={`${section} relative text-center`}>
          <h1 className="mx-auto max-w-3xl text-4xl font-semibold tracking-[-0.04em] sm:text-6xl">
            Get your startup <em className={accent}>ready</em> for India&apos;s DPDP Act
          </h1>
          <p className="page-enter mx-auto mt-6 max-w-xl text-muted">
            Find your gaps against the Digital Personal Data Protection Act, 2023 and the DPDP
            Rules, 2025, then work through them as a team.
          </p>
          <div className="mt-8">
            <PrimaryCta />
          </div>
          <figure className="mt-16">
            <ZoomOnScroll>
              <Image
                src="/product/dashboard.png"
                alt="Consentra dashboard showing a readiness score and scores by topic"
                width={1280}
                height={800}
                priority
                className={shot}
              />
            </ZoomOnScroll>
            <figcaption className="mt-3 text-xs text-muted">
              Real screens from Consentra, filled with sample answers.
            </figcaption>
          </figure>
        </div>
      </section>

      <section className={section} aria-labelledby="problem">
        <h2 id="problem" className={heading}>
          The dates and the <em className={accent}>stakes</em>
        </h2>
        <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {facts.map((fact) => (
            <li key={fact.id} className="flex">
              <TiltCard className="w-full p-6">
                <p className="font-mono text-2xl">
                  {typeof fact.value === "number" ? (
                    <>
                      {fact.prefix}
                      <CountUp value={fact.value} />
                      {fact.suffix}
                    </>
                  ) : (
                    fact.value
                  )}
                </p>
                <p className="mt-2 text-sm">{fact.label}</p>
                <p className="mt-2 text-xs text-muted">{fact.detail}</p>
                <p className="mt-3 font-mono text-xs text-muted">{fact.source}</p>
              </TiltCard>
            </li>
          ))}
        </ul>
      </section>

      <section className={section} aria-labelledby="how">
        <h2 id="how" className={`${heading} mb-10`}>
          How it <em className={accent}>works</em>
        </h2>
        <ZoomSteps
          steps={STEPS.map((step, index) => (
            <div key={step.title}>
              <p className="font-mono text-sm text-accent-text">0{index + 1}</p>
              <h3 className="mt-2 text-3xl font-semibold">{step.title}</h3>
              <p className="mt-4 max-w-xl text-muted">{step.text}</p>
              <p className="mt-6 text-sm">
                {step.ready ? "Available now" : "Planned, not yet available"}
              </p>
            </div>
          ))}
        />
      </section>

      <section className={section} aria-labelledby="modules">
        <h2 id="modules" className={heading}>
          What you can use <em className={accent}>today</em>
        </h2>
        <div className="mt-12 flex flex-col gap-20">
          {SCREENS.map((screen) => (
            <article key={screen.title} className="grid items-center gap-8 lg:grid-cols-[1fr_2fr]">
              <div>
                <h3 className="text-xl font-semibold">{screen.title}</h3>
                <WordReveal text={screen.text} className="mt-3 text-muted" />
              </div>
              <ZoomIn>
                <Image
                  src={screen.src}
                  alt={`Consentra ${screen.title.toLowerCase()} screen with sample answers`}
                  width={1280}
                  height={800}
                  className={shot}
                />
              </ZoomIn>
            </article>
          ))}
        </div>
      </section>

      <section className={section} aria-labelledby="security">
        <h2 id="security" className={heading}>
          Built with <em className={accent}>care</em>
        </h2>
        <p className="mt-4 max-w-xl text-muted">
          Each organization&apos;s data is scoped on the server, and the audit trail cannot be
          edited.{" "}
          <Link href="/security" className="link text-accent-text">
            Read what we do today
          </Link>
          .
        </p>
      </section>

      <section className={section} aria-labelledby="pricing">
        <h2 id="pricing" className={`${heading} mb-10`}>
          Simple <em className={accent}>pricing</em>
        </h2>
        <Plans />
      </section>

      <section className={section} aria-labelledby="faq">
        <h2 id="faq" className={`${heading} mb-8`}>
          Questions
        </h2>
        <div className="flex max-w-2xl flex-col divide-y divide-line">
          {FAQ.map((item) => (
            <details key={item.q} className="py-4">
              <summary className="cursor-pointer font-medium">{item.q}</summary>
              <p className="page-enter mt-2 text-sm text-muted">{item.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className={`${section} text-center`}>
        <h2 className={`${heading} mb-8`}>
          Start with where you <em className={accent}>stand</em>
        </h2>
        <PrimaryCta />
      </section>
    </>
  );
}
