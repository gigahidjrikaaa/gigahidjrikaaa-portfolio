// src/components/ExperienceModal.tsx
'use client';

import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence, type Variants } from 'framer-motion';
import Image from 'next/image';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import type { ExperienceResponse } from '@/services/api';
import { roleMeta, skillList } from '@/lib/experienceMeta';

type ExperienceModalProps = {
  open: boolean;
  onClose: () => void;
  experience: ExperienceResponse;
};

const modalVariants: Variants = {
  hidden: { opacity: 0, scale: 0.95, y: 20 },
  visible: { opacity: 1, scale: 1, y: 0, transition: { duration: 0.25, ease: [0.22, 1, 0.36, 1] } },
  exit: { opacity: 0, scale: 0.95, y: 20, transition: { duration: 0.2 } },
};

const overlayVariants: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: 0.2 } },
  exit: { opacity: 0, transition: { duration: 0.15 } },
};

// The API can return entities ("&amp;"); they must not reach the page as text.
function decodeEntities(raw: string): string {
  return raw
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Split the description into readable lines on newlines and inline bullets,
// stripping markdown list markers as we go.
function descriptionLinesOf(raw: string): string[] {
  if (!raw) return [];
  return raw
    .split(/\r?\n|\u2022/)
    .map((line) => decodeEntities(line.replace(/^\s*[-*]\s+/, '')))
    .filter((line) => line.length > 0);
}

// Periods may contain en-dashes; only plain hyphens reach the page.
function normalizePeriod(period: string): string {
  return period.replace(/[\u2013\u2014]/g, '-');
}

const ExperienceModal: React.FC<ExperienceModalProps> = ({ open, onClose, experience }) => {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (open) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [open]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && open) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!mounted) return null;

  const descriptionLines = descriptionLinesOf(experience.description);
  const skills = skillList(experience.skills);

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[9999] flex items-center justify-center p-4 sm:p-6"
          initial="hidden"
          animate="visible"
          exit="exit"
        >
          {/* Overlay */}
          <motion.div
            variants={overlayVariants}
            className="absolute inset-0 bg-black/50"
            onClick={onClose}
          />

          {/* Modal */}
          <motion.div
            variants={modalVariants}
            role="dialog"
            aria-modal="true"
            aria-label={`${experience.title} at ${experience.company}`}
            className="relative w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="relative border-b border-zinc-100 bg-white px-6 py-6 text-zinc-900 sm:px-8">
              {/* Close button */}
              <button
                onClick={onClose}
                className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-500 transition-colors hover:bg-zinc-50 hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900/20"
                aria-label="Close"
              >
                <X className="h-4 w-4" aria-hidden />
              </button>

              <div className="flex flex-col items-start gap-4 pr-10 sm:flex-row sm:gap-5">
                {/* Company logo, only when there is one */}
                {experience.company_logo_url ? (
                  <Image
                    src={experience.company_logo_url}
                    alt={experience.company}
                    width={56}
                    height={56}
                    className="h-14 w-14 shrink-0 rounded-lg object-contain"
                  />
                ) : null}

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-zinc-900">
                      {experience.title}
                    </h2>
                    {experience.is_current && (
                      <span className="text-sm font-medium text-emerald-600">Current</span>
                    )}
                  </div>
                  <p className="mt-1 text-zinc-600">{experience.company}</p>

                  <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-zinc-500 tabular-nums">
                    <span>{normalizePeriod(experience.period)}</span>
                    {experience.location ? <span>{experience.location}</span> : null}
                    {roleMeta(experience) ? <span>{roleMeta(experience)}</span> : null}
                  </div>
                </div>
              </div>
            </div>

            {/* Content */}
            <div className="max-h-[60vh] overflow-y-auto px-6 py-6 sm:px-8 sm:py-8">
              <h3 className="text-sm font-semibold text-zinc-900">In this role</h3>

              {descriptionLines.length > 1 ? (
                <ul className="mt-3 list-disc space-y-2 pl-5 text-zinc-600">
                  {descriptionLines.map((line, idx) => (
                    <li key={idx} className="leading-relaxed marker:text-zinc-400">
                      {line}
                    </li>
                  ))}
                </ul>
              ) : descriptionLines.length === 1 ? (
                <p className="mt-3 leading-relaxed text-zinc-600">{descriptionLines[0]}</p>
              ) : (
                <p className="mt-3 text-sm text-zinc-500">No details were added for this role yet.</p>
              )}

              {skills.length ? (
                <>
                  <h3 className="mt-8 text-sm font-semibold text-zinc-900">Skills</h3>
                  <ul className="mt-3 flex flex-wrap gap-2">
                    {skills.map((skill) => (
                      <li key={skill} className="rounded-full bg-zinc-100 px-3 py-1 text-sm text-zinc-700">
                        {skill}
                      </li>
                    ))}
                  </ul>
                </>
              ) : null}
            </div>

            {/* Footer */}
            <div className="flex flex-wrap items-center justify-end gap-3 border-t border-zinc-100 px-6 py-4 sm:px-8">
              {experience.link_url ? (
                <a
                  href={experience.link_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-lg border border-zinc-200 bg-white px-5 py-2.5 text-sm font-medium text-zinc-900 transition-colors hover:border-zinc-300"
                >
                  View link
                </a>
              ) : null}
              <button
                onClick={onClose}
                className="rounded-lg bg-zinc-900 px-6 py-2.5 text-sm font-medium text-white transition-colors hover:bg-zinc-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900/20"
              >
                Close
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
};

export default ExperienceModal;
