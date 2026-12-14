'use client';

import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import Image from 'next/image';
import { createPortal } from 'react-dom';
import {
  ArrowUpRight,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Users,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';

// ─── Types ────────────────────────────────────────────────────────────────────

type ProjectImage = { id: number; url: string; caption?: string; kind?: string; display_order?: number };

type Project = {
  id?: number;
  title: string;
  tagline?: string;
  description: string;
  github_url?: string;
  live_url?: string;
  case_study_url?: string;
  role?: string;
  team_size?: number;
  challenges?: string;
  solutions?: string;
  impact?: string;
  image_url?: string;
  thumbnail_url?: string;
  ui_image_url?: string;
  images?: ProjectImage[];
  is_featured?: boolean;
  is_active?: boolean;
  display_order?: number;
  features?: string[];
  tech_stack?: string[];
};

type ProjectModalProps = {
  open: boolean;
  onClose: () => void;
  project: Project;
};

// ─── Animation variants ───────────────────────────────────────────────────────

const overlayVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: 0.22 } },
  exit: { opacity: 0, transition: { duration: 0.18 } },
};

const modalVariants = {
  hidden: { opacity: 0, y: 32, scale: 0.97 },
  visible: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.3, ease: [0.22, 1, 0.36, 1] } },
  exit: { opacity: 0, y: 24, scale: 0.97, transition: { duration: 0.2 } },
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Placeholder paths and data URLs never make it into the gallery. */
function isUsableImage(url: string | null | undefined): url is string {
  if (!url) return false;
  const value = url.trim();
  if (!value) return false;
  if (value.startsWith('data:')) return false;
  if (value.toLowerCase().includes('placeholder')) return false;
  return true;
}

function NarrativeBlock({ title, body }: { title: string; body?: string }) {
  if (!body || !body.trim()) return null;
  return (
    <section>
      <h3 className="text-sm font-semibold text-zinc-900">{title}</h3>
      <p className="mt-1.5 text-sm leading-relaxed text-zinc-600">{body}</p>
    </section>
  );
}

// ─── Component ────────────────────────────────────────────────────────────────

const ProjectModal: React.FC<ProjectModalProps> = ({ open, onClose, project }) => {
  const [mounted, setMounted] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);

  // Gallery: sorted project images, falling back to the single main image.
  // When neither exists the modal renders without a gallery at all.
  const gallery: { url: string; caption?: string }[] = (() => {
    const usable = (project.images ?? [])
      .filter((img) => isUsableImage(img.url))
      .slice()
      .sort((a, b) => (a.display_order ?? 0) - (b.display_order ?? 0));
    if (usable.length) return usable;
    const fallback = [project.thumbnail_url, project.image_url, project.ui_image_url].find((url) =>
      isUsableImage(url)
    );
    return fallback ? [{ url: fallback }] : [];
  })();

  useEffect(() => { setMounted(true); }, []);

  // Reset image index when project changes
  useEffect(() => { setActiveIdx(0); }, [project]);

  // Body scroll lock
  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [open]);

  // Esc to close
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && open) onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  // Arrow key navigation
  useEffect(() => {
    if (!open || gallery.length <= 1) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') setActiveIdx(i => (i - 1 + gallery.length) % gallery.length);
      if (e.key === 'ArrowRight') setActiveIdx(i => (i + 1) % gallery.length);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, gallery.length]);

  if (!mounted) return null;

  const activeImage = gallery[activeIdx];
  const hasGallery = gallery.length > 0;
  const hasMeta = Boolean(project.role || project.team_size || project.is_active);

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[9999] flex items-end justify-center sm:items-center sm:p-4 md:p-6"
          initial="hidden"
          animate="visible"
          exit="exit"
        >
          {/* Backdrop */}
          <motion.div
            variants={overlayVariants}
            className="absolute inset-0 bg-zinc-950/60"
            onClick={onClose}
          />

          {/* Modal sheet */}
          <motion.div
            variants={modalVariants}
            role="dialog"
            aria-modal="true"
            aria-label={project.title}
            className="relative flex w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
            style={{ maxHeight: 'min(92vh, 900px)' }}
            onClick={(e: React.MouseEvent) => e.stopPropagation()}
          >
            {/* ── HEADER ─────────────────────────────────────────────────── */}
            <div className="flex items-start justify-between gap-4 border-b border-zinc-200 px-6 py-5">
              <div className="min-w-0">
                <h2 className="break-words text-2xl font-semibold tracking-tight text-zinc-900 md:text-3xl">
                  {project.title}
                </h2>
                {project.tagline && (
                  <p className="mt-1 break-words text-sm leading-relaxed text-zinc-600">
                    {project.tagline}
                  </p>
                )}
                {hasMeta && (
                  <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-500">
                    {project.role && <span>{project.role}</span>}
                    {project.team_size ? (
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3.5 w-3.5" aria-hidden />
                        {project.team_size > 1 ? `${project.team_size} people` : 'Solo'}
                      </span>
                    ) : null}
                    {project.is_active ? (
                      <span className="font-medium text-emerald-600">Active</span>
                    ) : null}
                  </div>
                )}
              </div>
              <button
                onClick={onClose}
                aria-label="Close"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-500 transition-colors hover:border-zinc-300 hover:text-zinc-900"
              >
                <X className="h-4 w-4" aria-hidden />
              </button>
            </div>

            {/* ── LINKS ──────────────────────────────────────────────────── */}
            {(project.live_url || project.github_url || project.case_study_url) && (
              <div className="flex flex-wrap gap-2 border-b border-zinc-200 px-6 py-4">
                {project.live_url && (
                  <a
                    href={project.live_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-800"
                  >
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                    Live demo
                  </a>
                )}
                {project.github_url && (
                  <a
                    href={project.github_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-700 transition-colors hover:border-zinc-300 hover:text-zinc-900"
                  >
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
                    Source
                  </a>
                )}
                {project.case_study_url && (
                  <a
                    href={project.case_study_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-700 transition-colors hover:border-zinc-300 hover:text-zinc-900"
                  >
                    <BookOpen className="h-3.5 w-3.5" aria-hidden />
                    Case study
                  </a>
                )}
              </div>
            )}

            {/* ── SCROLLABLE BODY ────────────────────────────────────────── */}
            <div className="flex-1 overflow-y-auto">
              <div className="space-y-7 px-6 py-6">
                {/* Gallery */}
                {hasGallery && activeImage ? (
                  <section>
                    <div className="relative aspect-[16/9] overflow-hidden rounded-2xl border border-zinc-200 bg-zinc-100">
                      <AnimatePresence mode="wait">
                        <motion.div
                          key={activeImage.url}
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          transition={{ duration: 0.25 }}
                          className="absolute inset-0"
                        >
                          <Image
                            src={activeImage.url}
                            alt={activeImage.caption ?? project.title}
                            fill
                            className="object-cover"
                            priority
                            sizes="(max-width: 896px) 100vw, 896px"
                          />
                        </motion.div>
                      </AnimatePresence>

                      {gallery.length > 1 ? (
                        <>
                          <button
                            onClick={() => setActiveIdx(i => (i - 1 + gallery.length) % gallery.length)}
                            aria-label="Previous image"
                            className="absolute left-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg border border-zinc-200 bg-white/90 text-zinc-600 transition-colors hover:text-zinc-900"
                          >
                            <ChevronLeft className="h-4 w-4" aria-hidden />
                          </button>
                          <button
                            onClick={() => setActiveIdx(i => (i + 1) % gallery.length)}
                            aria-label="Next image"
                            className="absolute right-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg border border-zinc-200 bg-white/90 text-zinc-600 transition-colors hover:text-zinc-900"
                          >
                            <ChevronRight className="h-4 w-4" aria-hidden />
                          </button>
                        </>
                      ) : null}
                    </div>

                    {gallery.length > 1 ? (
                      <p className="mt-2 text-right text-xs font-medium tabular-nums text-zinc-500">
                        {activeIdx + 1} / {gallery.length}
                      </p>
                    ) : null}

                    {gallery.length > 1 ? (
                      <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
                        {gallery.map((img, i) => (
                          <button
                            key={i}
                            onClick={() => setActiveIdx(i)}
                            aria-label={`Show image ${i + 1}`}
                            aria-pressed={i === activeIdx}
                            className={cn(
                              'relative h-14 w-20 shrink-0 overflow-hidden rounded-lg border-2 transition',
                              i === activeIdx
                                ? 'border-zinc-900'
                                : 'border-zinc-200 opacity-60 hover:opacity-100'
                            )}
                          >
                            <Image
                              src={img.url}
                              alt={img.caption ?? `Image ${i + 1}`}
                              fill
                              className="object-cover"
                              sizes="80px"
                            />
                          </button>
                        ))}
                      </div>
                    ) : null}
                  </section>
                ) : null}

                {/* Overview */}
                {project.description && project.description.trim() ? (
                  <section>
                    <h3 className="text-sm font-semibold text-zinc-900">Overview</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-zinc-600">
                      {project.description}
                    </p>
                  </section>
                ) : null}

                {/* Narrative */}
                {(project.challenges || project.solutions || project.impact) ? (
                  <div className="space-y-5">
                    <NarrativeBlock title="Problem" body={project.challenges} />
                    <NarrativeBlock title="What I built" body={project.solutions} />
                    <NarrativeBlock title="Result" body={project.impact} />
                  </div>
                ) : null}

                {/* Features */}
                {project.features && project.features.length > 0 ? (
                  <section>
                    <h3 className="text-sm font-semibold text-zinc-900">Features</h3>
                    <ul className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {project.features.map((feature, i) => (
                        <li key={i} className="flex items-start gap-2.5 text-sm text-zinc-600">
                          <Check className="mt-0.5 h-4 w-4 shrink-0 text-zinc-400" aria-hidden />
                          <span>{feature}</span>
                        </li>
                      ))}
                    </ul>
                  </section>
                ) : null}

                {/* Tech stack */}
                {project.tech_stack && project.tech_stack.length > 0 ? (
                  <section>
                    <h3 className="text-sm font-semibold text-zinc-900">Tech stack</h3>
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {project.tech_stack.map((tech, i) => (
                        <span
                          key={i}
                          className="rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1 font-mono text-xs text-zinc-700"
                        >
                          {tech}
                        </span>
                      ))}
                    </div>
                  </section>
                ) : null}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
};

export default ProjectModal;
