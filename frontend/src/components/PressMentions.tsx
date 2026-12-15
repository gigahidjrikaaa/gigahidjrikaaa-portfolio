"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, X } from "lucide-react";
import { apiService, PressMentionResponse } from "@/services/api";
import { useApiData } from "@/hooks/useApiData";
import { EASE_OUT } from "@/lib/motion";
import { decodeEntities } from "@/lib/text";
import PublicationMarquee, { getFaviconUrl } from "./PublicationMarquee";
import SectionBackdrop from "@/components/SectionBackdrop";

// ─── utils ────────────────────────────────────────────────────────────────────

function getDomain(url: string): string {
  try { return new URL(url).hostname.replace(/^www\./, ""); }
  catch { return url; }
}

function formatDate(dateStr: string): string {
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return dateStr;
  try {
    return date.toLocaleDateString("en-US", {
      month: "short", day: "numeric", year: "numeric",
    });
  } catch { return dateStr; }
}

// ─── Ledger row ───────────────────────────────────────────────────────────────

function MentionRow({ mention }: { mention: PressMentionResponse }) {
  const domain = mention.publication_url ? getDomain(mention.publication_url) : null;
  const favicon = getFaviconUrl(mention.publication_url);
  const title = decodeEntities(mention.title);

  return (
    <a
      href={mention.publication_url || "#"}
      target={mention.publication_url ? "_blank" : undefined}
      rel="noopener noreferrer"
      className="group block py-8"
    >
      {/* Outlet + date */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-zinc-500">
        {favicon ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={favicon}
            alt=""
            className="h-4 w-4 rounded-sm"
            onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }}
          />
        ) : null}
        <span className="font-medium text-zinc-500">
          {decodeEntities(mention.publication) || domain || "Press"}
        </span>
        {mention.publication_date ? (
          <span className="tabular-nums">{formatDate(mention.publication_date)}</span>
        ) : null}
        {mention.social_username ? (
          <span>{decodeEntities(mention.social_username)}</span>
        ) : null}
      </div>

      {/* Title */}
      <h3 className="mt-2 max-w-3xl text-xl md:text-2xl font-semibold tracking-tight text-zinc-900">
        {title}
      </h3>

      {/* Excerpt: clamped so the ledger stays scannable; the full text is on the article. */}
      {mention.excerpt ? (
        <p className="mt-2 line-clamp-3 max-w-prose text-sm leading-relaxed text-zinc-600">
          {decodeEntities(mention.excerpt)}
        </p>
      ) : null}

      {/* Link hint */}
      <span className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-zinc-400 transition-colors group-hover:text-zinc-700">
        Read the article
        <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden />
      </span>
    </a>
  );
}

// ─── Modal row (compact horizontal item inside the modal) ──────────────────────

function ModalMentionRow({ mention }: { mention: PressMentionResponse }) {
  const domain = mention.publication_url ? getDomain(mention.publication_url) : null;
  const favicon = getFaviconUrl(mention.publication_url);

  return (
    <a
      href={mention.publication_url || "#"}
      target={mention.publication_url ? "_blank" : undefined}
      rel="noopener noreferrer"
      className="group flex items-start gap-4 rounded-lg p-4 transition-colors hover:bg-zinc-50"
    >
      {/* Favicon */}
      <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50">
        {favicon ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={favicon}
            alt=""
            className="h-5 w-5 rounded-sm"
            onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }}
          />
        ) : null}
      </div>

      {/* Text */}
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-zinc-900">
          {decodeEntities(mention.title)}
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-500">
          <span>{decodeEntities(mention.publication) || domain || "Press"}</span>
          {mention.publication_date ? (
            <span className="tabular-nums">{formatDate(mention.publication_date)}</span>
          ) : null}
        </div>
      </div>

      <ArrowUpRight className="mt-1 h-4 w-4 shrink-0 text-zinc-400 transition-colors group-hover:text-zinc-700" aria-hidden />
    </a>
  );
}

// ─── All Mentions Modal ───────────────────────────────────────────────────────

function AllMentionsModal({
  mentions,
  onClose,
}: {
  mentions: PressMentionResponse[];
  onClose: () => void;
}) {
  const overlayRef = useRef<HTMLDivElement>(null);

  // Close on Escape
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // Lock body scroll
  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = ""; };
  }, []);

  const featured = mentions.filter((m) => m.is_featured);
  const regular  = mentions.filter((m) => !m.is_featured);

  return (
    <motion.div
      ref={overlayRef}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: "rgba(0,0,0,0.55)", backdropFilter: "blur(4px)" }}
      onClick={(e) => { if (e.target === overlayRef.current) onClose(); }}
    >
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 24 }}
        transition={{ duration: 0.3, ease: EASE_OUT }}
        className="relative flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-zinc-200 px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-zinc-900">All media coverage</h2>
            <p className="text-xs text-zinc-500">
              {mentions.length} article{mentions.length !== 1 ? "s" : ""}
            </p>
          </div>
          <button
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-zinc-200 text-zinc-500 transition-colors hover:bg-zinc-50 hover:text-zinc-900"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>

        {/* Scrollable list */}
        <div className="flex-1 overflow-y-auto px-4 py-4">
          {featured.length > 0 && (
            <div className="mb-5">
              <p className="mb-2 px-4 text-sm font-medium text-zinc-500">Featured</p>
              <div className="flex flex-col">
                {featured.map((m) => (
                  <ModalMentionRow key={m.id} mention={m} />
                ))}
              </div>
            </div>
          )}
          {regular.length > 0 && (
            <div>
              {featured.length > 0 && (
                <p className="mb-2 px-4 text-sm font-medium text-zinc-500">All articles</p>
              )}
              <div className="flex flex-col">
                {regular.map((m) => (
                  <ModalMentionRow key={m.id} mention={m} />
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="shrink-0 border-t border-zinc-200 px-6 py-3 text-center">
          <button
            onClick={onClose}
            className="text-sm font-medium text-zinc-500 transition-colors hover:text-zinc-900"
          >
            Close
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

// ─── Section ──────────────────────────────────────────────────────────────────

const REGULAR_PREVIEW = 6;

const PressMentions = () => {
  // Optional social-proof content: on error the section collapses instead of
  // showing a broken state (matches the empty behavior below).
  const { data: mentionsData, loading } = useApiData<PressMentionResponse[]>(() => apiService.getPressMentions());
  const mentions = mentionsData ?? [];
  const [modalOpen, setModalOpen] = useState(false);

  if (loading || mentions.length === 0) return null;

  const featured = mentions.filter((m) => m.is_featured);
  const regular = mentions.filter((m) => !m.is_featured);
  const hasMore = regular.length > REGULAR_PREVIEW;
  const visibleRegular = regular.slice(0, REGULAR_PREVIEW);

  return (
    <section id="press" className="relative overflow-clip bg-zinc-50 py-24 md:py-32">
      <SectionBackdrop variant="streams" />
      <div className="container relative z-10 mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5, ease: EASE_OUT }}
          className="mb-12 max-w-2xl"
        >
          <h2 className="text-3xl md:text-5xl font-semibold tracking-tight text-zinc-900">
            Press mentions
          </h2>
          <p className="mt-4 max-w-[60ch] text-zinc-600 leading-relaxed">
            Articles, interviews, and features across press and social media.
          </p>
        </motion.div>

        {/* Scrolling publication marquee */}
        <PublicationMarquee mentions={mentions} />

        {/* Ledger: featured first, then the latest regular mentions */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5, ease: EASE_OUT }}
          className="mt-8 divide-y divide-zinc-200 border-t border-zinc-200"
        >
          {featured.map((m) => (
            <MentionRow key={m.id} mention={m} />
          ))}
          {visibleRegular.map((m) => (
            <MentionRow key={m.id} mention={m} />
          ))}
        </motion.div>

        {/* Show more button */}
        {hasMore ? (
          <div className="mt-8 flex justify-center">
            <button
              onClick={() => setModalOpen(true)}
              className="inline-flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-5 py-2.5 text-sm font-medium text-zinc-700 transition-colors hover:border-zinc-400 hover:bg-zinc-50 hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900/20"
            >
              Show all {mentions.length} articles
              <ArrowUpRight className="h-4 w-4" aria-hidden />
            </button>
          </div>
        ) : null}
      </div>

      {/* All mentions modal */}
      <AnimatePresence>
        {modalOpen && (
          <AllMentionsModal mentions={mentions} onClose={() => setModalOpen(false)} />
        )}
      </AnimatePresence>
    </section>
  );
};

export default PressMentions;
