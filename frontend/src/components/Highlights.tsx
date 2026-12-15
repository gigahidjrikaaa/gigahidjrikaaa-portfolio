"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight, ExternalLink } from "lucide-react";
import SectionBackdrop from "@/components/SectionBackdrop";

const modes = [
  {
    name: "Full-time",
    title: "Senior / lead role",
    tagline: "Small team, high ownership, meaningful product.",
    description:
      "Open to senior or lead engineering positions at product companies. I thrive where engineering quality matters and people care about what they ship.",
    note: "Remote or hybrid, equity welcome",
    cta: { label: "Get in touch", href: "#contact", external: false },
  },
  {
    name: "Freelance",
    title: "Contract work",
    tagline: "I scope it, build it, hand it off clean.",
    description:
      "Available for short-to-mid-term contracts. Web apps, AI integrations, backend systems, performance work, anything full-stack.",
    note: "Web, AI, APIs, code audits",
    cta: { label: "Get in touch", href: "#contact", external: false },
  },
  {
    name: "Full team",
    title: "Project-based via PT Sumbu Inovasi Digital",
    tagline: "Officially contracted. Full team. End-to-end.",
    description:
      "As founder & tech lead of PT Sumbu Inovasi Digital, a registered Indonesian tech company, I can take on larger projects with a team covering design, frontend, backend, and AI. Properly invoiced and contracted.",
    note: "Official PT, full-stack team, design to deployment",
    cta: { label: "Visit sumbu.xyz", href: "https://sumbu.xyz", external: true },
    ctaSecondary: { label: "Get in touch", href: "#contact" },
  },
];

type Mode = (typeof modes)[number];

const ModeCtas = ({ mode }: { mode: Mode }) => (
  <div className="flex flex-wrap items-center gap-3 lg:justify-end">
    {mode.cta.external ? (
      <a
        href={mode.cta.href}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-800"
      >
        {mode.cta.label}
        <ExternalLink size={13} aria-hidden />
      </a>
    ) : (
      <Link
        href={mode.cta.href}
        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-900 transition-colors hover:border-zinc-300"
      >
        {mode.cta.label}
        <ArrowUpRight size={13} aria-hidden />
      </Link>
    )}
    {"ctaSecondary" in mode && mode.ctaSecondary && (
      <Link
        href={mode.ctaSecondary.href}
        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-900 transition-colors hover:border-zinc-300"
      >
        {mode.ctaSecondary.label}
        <ArrowUpRight size={13} aria-hidden />
      </Link>
    )}
  </div>
);

const Highlights = () => {
  const reduceMotion = useReducedMotion();

  return (
    <section
      id="highlights"
      className="relative overflow-clip bg-zinc-50 py-24 md:py-32"
    >
      <SectionBackdrop variant="streams" />
      <div className="container relative z-10 mx-auto px-4 sm:px-6 lg:px-8">

        {/* ── Header ────────────────────────────────────────────── */}
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 16 }}
          whileInView={reduceMotion ? undefined : { opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.4 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="mb-12 md:mb-16"
        >
          <h2 className="text-3xl md:text-5xl font-semibold tracking-tight text-zinc-900">
            Available now. Three ways to work.
          </h2>
          <p className="mt-4 max-w-[60ch] text-zinc-600 leading-relaxed">
            Whether you need a single engineer or a full development team,
            there&apos;s an engagement that fits.
          </p>
        </motion.div>

        {/* ── Mode rows ─────────────────────────────────────────── */}
        <div className="divide-y divide-zinc-200 border-t border-zinc-200">
          {modes.map((mode, i) => (
            <motion.div
              key={mode.name}
              initial={reduceMotion ? false : { opacity: 0, y: 12 }}
              whileInView={reduceMotion ? undefined : { opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{ duration: 0.45, delay: i * 0.08, ease: [0.22, 1, 0.36, 1] }}
              className="py-8"
            >
              <div className="grid gap-4 lg:grid-cols-[1fr_auto] lg:items-center lg:gap-12">

                {/* Main content */}
                <div className="space-y-2">
                  <h3 className="text-lg font-semibold text-zinc-900 sm:text-xl">
                    {mode.name}
                  </h3>
                  <div className="flex flex-wrap items-baseline gap-x-3">
                    <span className="text-sm font-medium text-zinc-900">
                      {mode.title}
                    </span>
                    <span className="text-sm text-zinc-500">{mode.tagline}</span>
                  </div>
                  <p className="text-sm leading-relaxed text-zinc-600 max-w-xl">
                    {mode.description}
                  </p>
                  <p className="text-xs text-zinc-500">{mode.note}</p>
                </div>

                {/* CTAs */}
                <ModeCtas mode={mode} />
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default Highlights;
