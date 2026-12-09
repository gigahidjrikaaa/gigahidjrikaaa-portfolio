"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";

import { ArrowLeft, ArrowRight, Check, Copy, Star, User } from "lucide-react";
import { apiService, TestimonialSubmit } from "@/services/api";
import { EASE_OUT } from "@/lib/motion";

// ─── Copy ─────────────────────────────────────────────────────────────────────

const copy = {
  backLink: "Back to portfolio",
  heading: "Vouch for Giga.",
  subheading:
    "We've collaborated — now let the internet know. Your words help future partners understand what it's like to build together.",
  previewEyebrow: "Live preview",
  previewEmpty: "Your vouch takes shape here as you type.",
  nameLabel: "Your name",
  namePlaceholder: "Ada Lovelace",
  roleLabel: "Your role / title",
  rolePlaceholder: "Software Engineer",
  companyLabel: "Company",
  companyPlaceholder: "Acme Corp",
  optional: "optional",
  ratingLabel: "How would you rate the collaboration?",
  testimonialLabel: "Your words",
  testimonialPlaceholder: "Working with Giga was… (tell it like you'd tell a friend)",
  testimonialHint: "Be honest, be specific. The best vouches are stories.",
  contextLabel: "How did we work together?",
  contextHint: "Pick one or write your own.",
  linkedinLabel: "LinkedIn URL",
  linkedinPlaceholder: "https://linkedin.com/in/…",
  emailLabel: "Your email",
  emailPlaceholder: "you@example.com",
  emailHint: "For a confirmation when your vouch goes live. Never shown publicly.",
  moderationNote: "Every vouch is reviewed before it appears on the site.",
  submit: "Send my vouch",
  submitting: "Sending…",
  progressLabel: "Vouch completeness",
  successHeading: "Thank you.",
  successBody:
    "Your words mean a lot. The vouch is in review — expect a confirmation email the moment it's live.",
  successWallLink: "Read the wall of kind words",
  shareHeading: "Know someone else who's worked with Giga?",
  shareBody: "Share this page with them.",
  copyLink: "Copy page link",
  copied: "Copied!",
};

// ─── Limits (mirrors the backend schema so validation never surprises) ────────

const CONTENT_MIN = 10;
const CONTENT_MAX = 2000;
const SHORT_MAX = 100;
const RELATION_MAX = 200;
const LINKEDIN_MAX = 500;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const URL_RE = /^https?:\/\/[^\s]+\.[^\s]{2,}$/i;

const ratingLabels: Record<number, string> = {
  1: "Not great",
  2: "It was okay",
  3: "Good experience",
  4: "Really enjoyed it",
  5: "Absolutely stellar",
};

const relationChips = [
  "Client project",
  "Work colleague",
  "Hackathon teammate",
  "Open-source collaborator",
  "Mentor",
];

// ─── Form state & validation ──────────────────────────────────────────────────

type FormState = {
  name: string;
  role: string;
  company: string;
  project_relation: string;
  rating: number;
  content: string;
  linkedin_url: string;
  submitter_email: string;
};

const initialForm: FormState = {
  name: "",
  role: "",
  company: "",
  project_relation: "",
  rating: 0,
  content: "",
  linkedin_url: "",
  submitter_email: "",
};

type FieldErrors = Partial<Record<keyof FormState, string>>;

const REQUIRED_FIELDS = ["name", "role", "content", "submitter_email"] as const;

const fieldLabels: Record<string, string> = {
  name: "your name",
  role: "your role",
  content: "your words",
  submitter_email: "your email",
  linkedin_url: "your LinkedIn URL",
};

function validateField(field: keyof FormState, form: FormState): string | undefined {
  switch (field) {
    case "name":
      return form.name.trim() ? undefined : "Your name is required.";
    case "role":
      return form.role.trim() ? undefined : "Your role is required.";
    case "content":
      return form.content.trim().length < CONTENT_MIN
        ? `Please write at least ${CONTENT_MIN} characters.`
        : undefined;
    case "submitter_email":
      if (!form.submitter_email.trim()) return "Email is required.";
      return EMAIL_RE.test(form.submitter_email.trim())
        ? undefined
        : "Please enter a valid email address.";
    case "linkedin_url":
      if (!form.linkedin_url.trim()) return undefined;
      return URL_RE.test(form.linkedin_url.trim())
        ? undefined
        : "Include the full URL, starting with https://";
    default:
      return undefined;
  }
}

function validate(form: FormState): FieldErrors {
  const errors: FieldErrors = {};
  for (const field of [...REQUIRED_FIELDS, "linkedin_url"] as const) {
    const message = validateField(field, form);
    if (message) errors[field] = message;
  }
  return errors;
}

function inputClass(hasError: boolean) {
  return [
    "w-full rounded-xl border bg-white px-4 py-3.5 text-base text-zinc-900 placeholder-zinc-300",
    "transition-colors duration-300 focus:outline-none focus:ring-4",
    hasError
      ? "border-red-300 focus:border-red-400 focus:ring-red-100"
      : "border-zinc-200 hover:border-zinc-300 focus:border-zinc-900 focus:ring-zinc-900/5",
  ].join(" ");
}

/** aria-describedby wiring: hint lives outside, error lives below the input. */
function describedBy(inputId: string, hint?: string, error?: string) {
  return (
    [hint ? `${inputId}-hint` : null, error ? `${inputId}-error` : null]
      .filter(Boolean)
      .join(" ") || undefined
  );
}

// ─── Field wrapper: properly wired label + hint/error slots ──────────────────

function Field({
  inputId,
  label,
  hint,
  error,
  optional,
  children,
}: {
  inputId: string;
  label: string;
  hint?: string;
  error?: string;
  optional?: boolean;
  children: React.ReactNode;
}) {
  // Global MotionConfig already collapses transforms under reduced motion;
  // this only softens the error's entrance.
  const reduceMotion = useReducedMotion();
  return (
    <div className="flex flex-col">
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <label
          htmlFor={inputId}
          className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500"
        >
          {label}{" "}
          {optional ? (
            <span className="normal-case tracking-normal text-zinc-300">· {copy.optional}</span>
          ) : null}
        </label>
        {hint ? (
          <span id={`${inputId}-hint`} className="text-xs text-zinc-400">
            {hint}
          </span>
        ) : null}
      </div>
      {children}
      <div className="mt-1.5 min-h-[18px]">
        <AnimatePresence initial={false}>
          {error ? (
            <motion.p
              id={`${inputId}-error`}
              initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15, ease: EASE_OUT }}
              className="text-xs font-medium text-red-500"
              role="alert"
            >
              {error}
            </motion.p>
          ) : null}
        </AnimatePresence>
      </div>
    </div>
  );
}

// ─── Star rating: roving-tabindex radiogroup with arrow-key support ──────────

function StarRating({
  value,
  onChange,
  reduceMotion,
}: {
  value: number;
  onChange: (star: number) => void;
  reduceMotion: boolean | null;
}) {
  const [hovered, setHovered] = useState(0);
  const starRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const active = hovered || value;

  const moveTo = (star: number) => {
    const clamped = Math.min(5, Math.max(1, star));
    onChange(clamped);
    starRefs.current[clamped - 1]?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent, star: number) => {
    switch (e.key) {
      case "ArrowRight":
      case "ArrowUp":
        e.preventDefault();
        moveTo(star + 1);
        break;
      case "ArrowLeft":
      case "ArrowDown":
        e.preventDefault();
        moveTo(star - 1);
        break;
      case "Home":
        e.preventDefault();
        moveTo(1);
        break;
      case "End":
        e.preventDefault();
        moveTo(5);
        break;
    }
  };

  return (
    <div
      role="radiogroup"
      aria-labelledby="rating-legend"
      className="mt-4 flex flex-wrap items-center gap-1.5"
      onMouseLeave={() => setHovered(0)}
    >
      {[1, 2, 3, 4, 5].map((star) => {
        const filled = star <= active;
        return (
          <button
            key={star}
            ref={(el) => {
              starRefs.current[star - 1] = el;
            }}
            type="button"
            role="radio"
            aria-checked={value === star}
            aria-label={`${star} star${star > 1 ? "s" : ""}${ratingLabels[star] ? ` — ${ratingLabels[star]}` : ""}`}
            tabIndex={star === (value || 1) ? 0 : -1}
            onClick={() => onChange(star)}
            onKeyDown={(e) => handleKeyDown(e, star)}
            onMouseEnter={() => setHovered(star)}
            onFocus={() => setHovered(star)}
            onBlur={() => setHovered(0)}
            className="rounded-md p-1 transition-transform duration-150 active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900"
          >
            <motion.span
              animate={
                value === star && !reduceMotion ? { scale: [1, 1.25, 1] } : { scale: 1 }
              }
              transition={{ duration: 0.35, ease: EASE_OUT }}
              className="block"
            >
              <Star
                className={`h-9 w-9 transition-colors duration-200 ${
                  filled ? "text-zinc-900" : "text-zinc-200"
                }`}
                fill={filled ? "currentColor" : "none"}
              />
            </motion.span>
          </button>
        );
      })}
      <div className="ml-3 min-h-[20px]" aria-hidden="true">
        <AnimatePresence mode="wait" initial={false}>
          {active > 0 ? (
            <motion.span
              key={active}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.15 }}
              className="block text-sm font-medium text-zinc-500"
            >
              {ratingLabels[active]}
            </motion.span>
          ) : null}
        </AnimatePresence>
      </div>
    </div>
  );
}

// ─── Live preview: mirrors the published card on the testimonials wall ───────

function PreviewCard({ form, reduceMotion }: { form: FormState; reduceMotion: boolean | null }) {
  const letter = form.name.trim().charAt(0).toUpperCase();
  const quote = form.content.trim();
  const meta = [form.role, form.company].filter(Boolean).join(" · ");

  return (
    <figure className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm">
      <div className="flex items-center gap-0.5" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((i) => (
          <Star
            key={i}
            className={`h-4 w-4 transition-colors duration-300 ${
              i <= form.rating ? "text-zinc-900" : "text-zinc-200"
            }`}
            fill={i <= form.rating ? "currentColor" : "none"}
          />
        ))}
      </div>

      <blockquote className="mt-4 min-h-[72px] text-[15px] italic leading-relaxed text-zinc-700">
        {quote ? (
          <motion.span
            key={quote.slice(0, 24)}
            initial={reduceMotion ? false : { opacity: 0.4 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.25 }}
          >
            &ldquo;{quote}&rdquo;
          </motion.span>
        ) : (
          <span className="not-italic text-zinc-300">&ldquo;{copy.previewEmpty}&rdquo;</span>
        )}
      </blockquote>

      <figcaption className="mt-5 flex items-center gap-3 border-t border-zinc-100 pt-4">
        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-semibold text-white transition-colors duration-300 ${
            letter ? "bg-zinc-900" : "bg-zinc-300"
          }`}
          aria-hidden="true"
        >
          {letter ? (
            <motion.span
              key={letter}
              initial={reduceMotion ? false : { opacity: 0, scale: 0.85 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.18, ease: EASE_OUT }}
              className="text-sm"
            >
              {letter}
            </motion.span>
          ) : (
            <User className="h-4 w-4 text-white" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-zinc-900">
            {form.name.trim() || "Your name"}
          </p>
          <p className="truncate text-xs text-zinc-500">{meta || "Your role"}</p>
        </div>
        {form.project_relation.trim() ? (
          <span className="hidden shrink-0 rounded-full border border-zinc-200 px-3 py-1 text-[11px] font-medium text-zinc-500 sm:inline-block">
            {form.project_relation}
          </span>
        ) : null}
      </figcaption>
    </figure>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function VouchForm() {
  const reduceMotion = useReducedMotion();
  const [form, setForm] = useState<FormState>(initialForm);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [attempted, setAttempted] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [serverError, setServerError] = useState("");
  const [copied, setCopied] = useState(false);

  const summaryRef = useRef<HTMLDivElement>(null);
  const columnRef = useRef<HTMLDivElement>(null);

  const set = (field: keyof FormState, value: string | number) => {
    setForm((f) => ({ ...f, [field]: value }));
    // Live-clear an error the moment the fix lands.
    setErrors((e) => (e[field] ? { ...e, [field]: undefined } : e));
  };

  const blur = (field: keyof FormState) => {
    const message = validateField(field, form);
    setErrors((e) => ({ ...e, [field]: message }));
  };

  const emailValid = EMAIL_RE.test(form.submitter_email.trim());

  const progress = useMemo(() => {
    const checks = [
      form.name.trim().length > 0,
      form.role.trim().length > 0,
      form.content.trim().length >= CONTENT_MIN,
      emailValid,
    ];
    return Math.round((checks.filter(Boolean).length / checks.length) * 100);
  }, [form, emailValid]);

  // Visible error summary after a failed submit; items disappear as fields fix.
  const summary = useMemo(
    () =>
      attempted
        ? (Object.keys(errors) as (keyof FormState)[])
            .filter((f) => errors[f])
            .map((f) => ({ field: f, id: `vouch-${f}`, label: fieldLabels[f] ?? f }))
        : [],
    [attempted, errors]
  );

  // Hand focus to the summary once React has rendered it.
  useEffect(() => {
    if (summary.length > 0) summaryRef.current?.focus();
  }, [summary.length]);

  useEffect(() => {
    if (submitted) {
      columnRef.current?.scrollIntoView({
        behavior: reduceMotion ? "auto" : "smooth",
        block: "start",
      });
    }
  }, [submitted, reduceMotion]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs = validate(form);
    if (Object.keys(errs).some((k) => errs[k as keyof FieldErrors])) {
      setErrors(errs);
      setAttempted(true);
      return; // focus lands on the summary via the effect above
    }

    setLoading(true);
    setServerError("");
    try {
      const payload: TestimonialSubmit = {
        name: form.name.trim(),
        role: form.role.trim(),
        company: form.company.trim() || undefined,
        content: form.content.trim(),
        rating: form.rating || undefined,
        project_relation: form.project_relation.trim() || undefined,
        linkedin_url: form.linkedin_url.trim() || undefined,
        submitter_email: form.submitter_email.trim(),
      };
      await apiService.submitTestimonial(payload);
      setSubmitted(true);
    } catch {
      setServerError("Something went wrong. Please try again in a moment.");
    } finally {
      setLoading(false);
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable (permissions / insecure context) — no-op.
    }
  };

  const inputProps = (field: keyof FormState, inputId: string) => ({
    id: inputId,
    "aria-invalid": errors[field] ? true : undefined,
    "aria-describedby": describedBy(inputId, undefined, errors[field]),
  });

  return (
    <>
      <div className="bg-zinc-50 text-zinc-900">
        <div className="grid lg:grid-cols-[0.95fr_1.05fr]">
          {/* ── Left: brand panel + live preview ─────────────────────────── */}
          <motion.div
            initial={reduceMotion ? false : { opacity: 0, x: -24 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.8, ease: EASE_OUT }}
            className="flex flex-col border-b border-zinc-200 bg-white px-6 pb-12 pt-28 sm:px-10 lg:sticky lg:top-0 lg:h-screen lg:overflow-y-auto lg:border-b-0 lg:border-r lg:px-14 lg:pt-32"
          >
            <div>
              <Link
                href="/"
                className="group inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-zinc-400 transition-colors hover:text-zinc-900"
              >
                <ArrowLeft className="h-3.5 w-3.5 transition-transform duration-300 [@media(hover:hover)]:group-hover:-translate-x-1" />
                {copy.backLink}
              </Link>

              <motion.div
                initial={reduceMotion ? false : { opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.6, ease: EASE_OUT, delay: 0.15 }}
                className="mt-10"
              >
                <Image
                  src="/giga-pics/giga-5.webp"
                  alt="Giga Hidjrika"
                  width={88}
                  height={88}
                  priority
                  className="rounded-full object-cover ring-1 ring-zinc-200"
                />
              </motion.div>

              <h1 className="mt-8 text-5xl font-medium tracking-tighter text-zinc-900 sm:text-6xl xl:text-7xl">
                {copy.heading}
              </h1>
              <p className="mt-6 max-w-md text-lg leading-relaxed text-zinc-500">
                {copy.subheading}
              </p>

              {/* Live preview — desktop lives here, follows every keystroke */}
              <motion.div
                initial={reduceMotion ? false : { opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.7, ease: EASE_OUT, delay: 0.35 }}
                className="mt-12 hidden lg:block"
              >
                <div className="mb-3 flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  <span className="text-[10px] font-semibold uppercase tracking-[0.24em] text-zinc-400">
                    {copy.previewEyebrow}
                  </span>
                </div>
                <PreviewCard form={form} reduceMotion={reduceMotion} />
              </motion.div>
            </div>

            <p className="mt-10 hidden items-center gap-2 text-xs text-zinc-400 lg:flex [@media(max-height:820px)]:hidden">
              <Check className="h-3.5 w-3.5 text-emerald-500" />
              {copy.moderationNote}
            </p>
          </motion.div>

          {/* ── Right: the form ──────────────────────────────────────────── */}
          <div ref={columnRef} className="scroll-mt-24 px-6 pb-28 pt-12 sm:px-10 lg:px-14 lg:pt-32">
            <AnimatePresence mode="wait">
              {submitted ? (
                /* ── Success ────────────────────────────────────────────── */
                <motion.div
                  key="success"
                  initial={reduceMotion ? false : { opacity: 0, y: 24 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.5, ease: EASE_OUT }}
                  className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center text-center"
                >
                  <motion.div
                    initial={reduceMotion ? false : { scale: 0.7, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ delay: 0.1, duration: 0.45, ease: EASE_OUT }}
                    className="flex h-20 w-20 items-center justify-center rounded-full border border-emerald-200 bg-emerald-50"
                  >
                    <svg viewBox="0 0 24 24" className="h-9 w-9" fill="none" aria-hidden="true">
                      <motion.path
                        d="M5 13l4 4L19 7"
                        stroke="#059669"
                        strokeWidth={2.5}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        initial={reduceMotion ? false : { pathLength: 0 }}
                        animate={{ pathLength: 1 }}
                        transition={{ duration: 0.45, delay: 0.3, ease: EASE_OUT }}
                      />
                    </svg>
                  </motion.div>

                  <h2 className="mt-8 text-4xl font-medium tracking-tighter text-zinc-900 sm:text-5xl">
                    {copy.successHeading}
                  </h2>
                  <p className="mt-5 leading-relaxed text-zinc-500">{copy.successBody}</p>

                  <div className="mt-12 w-full">
                    <p className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-400">
                      {copy.shareHeading}
                    </p>
                    <p className="mt-2 text-sm text-zinc-500">{copy.shareBody}</p>
                    <button
                      onClick={handleCopyLink}
                      className="mt-6 inline-flex items-center justify-center gap-2.5 rounded-full bg-zinc-900 px-7 py-3.5 text-sm font-semibold text-white transition-colors duration-200 hover:bg-zinc-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 focus-visible:ring-offset-2 active:scale-[0.98]"
                    >
                      {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                      {copied ? copy.copied : copy.copyLink}
                    </button>
                    <div className="mt-8 flex items-center justify-center gap-6 text-sm font-medium">
                      <Link
                        href="/"
                        className="text-zinc-500 underline decoration-zinc-300 underline-offset-4 transition-colors hover:text-zinc-900"
                      >
                        {copy.backLink}
                      </Link>
                      <Link
                        href="/#testimonials"
                        className="text-zinc-500 underline decoration-zinc-300 underline-offset-4 transition-colors hover:text-zinc-900"
                      >
                        {copy.successWallLink}
                      </Link>
                    </div>
                  </div>
                </motion.div>
              ) : (
                /* ── Form ───────────────────────────────────────────────── */
                <motion.div
                  key="form"
                  initial={reduceMotion ? false : { opacity: 0, y: 24 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -16 }}
                  transition={{ duration: 0.5, ease: EASE_OUT }}
                  className="mx-auto max-w-2xl"
                >
                  {/* Completion progress — purely visual, aria-hidden */}
                  <div className="mb-12" aria-hidden="true">
                    <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.24em] text-zinc-400">
                      <span>{copy.progressLabel}</span>
                      <span className="tabular-nums">{progress}%</span>
                    </div>
                    <div className="mt-2.5 h-1 overflow-hidden rounded-full bg-zinc-200">
                      <motion.div
                        className="h-full w-full origin-left rounded-full bg-emerald-500"
                        initial={false}
                        animate={{ scaleX: progress / 100 }}
                        transition={{ duration: 0.4, ease: EASE_OUT }}
                      />
                    </div>
                  </div>

                  {/* Error summary — receives focus after a failed submit */}
                  <AnimatePresence initial={false}>
                    {summary.length > 0 ? (
                      <motion.div
                        ref={summaryRef}
                        tabIndex={-1}
                        role="alert"
                        initial={reduceMotion ? false : { opacity: 0, y: -8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.25, ease: EASE_OUT }}
                        className="mb-10 rounded-2xl border border-red-200 bg-red-50 p-5 focus:outline-none"
                      >
                        <p className="text-sm font-semibold text-red-700">
                          Almost there — {summary.length === 1 ? "one thing" : `${summary.length} things`} to fix:
                        </p>
                        <ul className="mt-2 list-inside space-y-1.5">
                          {summary.map((item) => (
                            <li key={item.field}>
                              <a
                                href={`#${item.id}`}
                                onClick={(e) => {
                                  e.preventDefault();
                                  const el = document.getElementById(item.id);
                                  el?.scrollIntoView({
                                    behavior: reduceMotion ? "auto" : "smooth",
                                    block: "center",
                                  });
                                  el?.focus({ preventScroll: true });
                                }}
                                className="text-sm font-medium text-red-600 underline decoration-red-300 underline-offset-2 transition-colors hover:text-red-700"
                              >
                                {item.label}
                              </a>
                            </li>
                          ))}
                        </ul>
                      </motion.div>
                    ) : null}
                  </AnimatePresence>

                  <form onSubmit={handleSubmit} noValidate aria-busy={loading} className="space-y-12">
                    {/* Who are you */}
                    <section className="grid gap-6 sm:grid-cols-2">
                      <Field inputId="vouch-name" label={copy.nameLabel} error={errors.name}>
                        <input
                          type="text"
                          autoComplete="name"
                          placeholder={copy.namePlaceholder}
                          value={form.name}
                          maxLength={SHORT_MAX}
                          onChange={(e) => set("name", e.target.value)}
                          onBlur={() => blur("name")}
                          className={inputClass(!!errors.name)}
                          {...inputProps("name", "vouch-name")}
                        />
                      </Field>
                      <Field inputId="vouch-role" label={copy.roleLabel} error={errors.role}>
                        <input
                          type="text"
                          autoComplete="organization-title"
                          placeholder={copy.rolePlaceholder}
                          value={form.role}
                          maxLength={SHORT_MAX}
                          onChange={(e) => set("role", e.target.value)}
                          onBlur={() => blur("role")}
                          className={inputClass(!!errors.role)}
                          {...inputProps("role", "vouch-role")}
                        />
                      </Field>
                      <Field inputId="vouch-company" label={copy.companyLabel} optional>
                        <input
                          type="text"
                          autoComplete="organization"
                          placeholder={copy.companyPlaceholder}
                          value={form.company}
                          maxLength={SHORT_MAX}
                          onChange={(e) => set("company", e.target.value)}
                          className={inputClass(false)}
                          {...inputProps("company", "vouch-company")}
                        />
                      </Field>
                      <Field inputId="vouch-linkedin" label={copy.linkedinLabel} optional error={errors.linkedin_url}>
                        <input
                          type="url"
                          placeholder={copy.linkedinPlaceholder}
                          value={form.linkedin_url}
                          maxLength={LINKEDIN_MAX}
                          onChange={(e) => set("linkedin_url", e.target.value)}
                          onBlur={() => blur("linkedin_url")}
                          className={inputClass(!!errors.linkedin_url)}
                          {...inputProps("linkedin_url", "vouch-linkedin")}
                        />
                      </Field>
                    </section>

                    {/* Rating — optional, radiogroup semantics */}
                    <fieldset>
                      <legend
                        id="rating-legend"
                        className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500"
                      >
                        {copy.ratingLabel}{" "}
                        <span className="normal-case tracking-normal text-zinc-300">
                          · {copy.optional}
                        </span>
                      </legend>
                      <StarRating
                        value={form.rating}
                        onChange={(star) => set("rating", star)}
                        reduceMotion={reduceMotion}
                      />
                    </fieldset>

                    {/* Words */}
                    <Field
                      inputId="vouch-content"
                      label={copy.testimonialLabel}
                      hint={`${form.content.length} / ${CONTENT_MAX}`}
                      error={errors.content}
                    >
                      <textarea
                        placeholder={copy.testimonialPlaceholder}
                        value={form.content}
                        maxLength={CONTENT_MAX}
                        rows={5}
                        onChange={(e) => set("content", e.target.value)}
                        onBlur={() => blur("content")}
                        className={`${inputClass(!!errors.content)} resize-none leading-relaxed`}
                        {...inputProps("content", "vouch-content")}
                      />
                    </Field>

                    {/* Context */}
                    <section className="space-y-5">
                      <Field
                        inputId="vouch-relation"
                        label={copy.contextLabel}
                        hint={copy.contextHint}
                        optional
                      >
                        <input
                          type="text"
                          placeholder="or describe it in your own words…"
                          value={form.project_relation}
                          maxLength={RELATION_MAX}
                          onChange={(e) => set("project_relation", e.target.value)}
                          className={inputClass(false)}
                          {...inputProps("project_relation", "vouch-relation")}
                        />
                      </Field>
                      <div className="-mt-2 flex flex-wrap gap-2">
                        {relationChips.map((chip) => {
                          const active = form.project_relation === chip;
                          return (
                            <button
                              key={chip}
                              type="button"
                              aria-pressed={active}
                              onClick={() => set("project_relation", active ? "" : chip)}
                              className={`rounded-full px-4 py-2 text-sm font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 focus-visible:ring-offset-2 active:scale-[0.97] ${
                                active
                                  ? "bg-zinc-900 text-white"
                                  : "border border-zinc-200 bg-white text-zinc-600 hover:border-zinc-400"
                              }`}
                            >
                              {chip}
                            </button>
                          );
                        })}
                      </div>
                    </section>

                    {/* Email */}
                    <Field
                      inputId="vouch-email"
                      label={copy.emailLabel}
                      hint={copy.emailHint}
                      error={errors.submitter_email}
                    >
                      <input
                        type="email"
                        autoComplete="email"
                        placeholder={copy.emailPlaceholder}
                        value={form.submitter_email}
                        onChange={(e) => set("submitter_email", e.target.value)}
                        onBlur={() => blur("submitter_email")}
                        className={inputClass(!!errors.submitter_email)}
                        {...inputProps("submitter_email", "vouch-email")}
                      />
                    </Field>

                    {/* Mobile preview */}
                    <div className="lg:hidden">
                      <div className="mb-3 flex items-center gap-2">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                        <span className="text-[10px] font-semibold uppercase tracking-[0.24em] text-zinc-400">
                          {copy.previewEyebrow}
                        </span>
                      </div>
                      <PreviewCard form={form} reduceMotion={reduceMotion} />
                    </div>

                    {serverError ? (
                      <motion.p
                        initial={reduceMotion ? false : { opacity: 0 }}
                        animate={{ opacity: 1 }}
                        className="rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm font-medium text-red-600"
                        role="alert"
                      >
                        {serverError}
                      </motion.p>
                    ) : null}

                    {/* Submit */}
                    <div className="pt-2">
                      <button
                        type="submit"
                        disabled={loading}
                        className="group inline-flex w-full items-center justify-between gap-6 rounded-2xl bg-zinc-900 px-7 py-5 text-white transition-all duration-200 hover:bg-zinc-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 focus-visible:ring-offset-2 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-70 sm:w-auto sm:min-w-[300px]"
                      >
                        <span className="text-sm font-semibold uppercase tracking-[0.14em]">
                          {loading ? copy.submitting : copy.submit}
                        </span>
                        {loading ? (
                          <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" aria-hidden="true" />
                        ) : (
                          <ArrowRight
                            className="h-4 w-4 transition-transform duration-300 [@media(hover:hover)]:group-hover:translate-x-1.5"
                            aria-hidden="true"
                          />
                        )}
                      </button>
                      <p className="mt-4 flex items-center gap-2 text-xs text-zinc-400">
                        <Check className="h-3.5 w-3.5 text-emerald-500" />
                        {copy.moderationNote}
                      </p>
                    </div>
                  </form>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </>
  );
}
