// src/components/Experience.tsx
"use client";

import { useState } from 'react';
import Image from 'next/image';
import { motion } from 'framer-motion';
import { ChevronRight } from 'lucide-react';
import { apiService, ExperienceResponse } from '@/services/api';
import { useApiData } from '@/hooks/useApiData';
import ExperienceModal from './ExperienceModal';
import { roleMeta } from '@/lib/experienceMeta';
import SectionBackdrop from '@/components/SectionBackdrop';

// Pull a plain-text preview from markdown-ish description string
function descriptionPreview(raw: string, maxLen = 160): string {
  if (!raw) return '';
  // Strip markdown list markers and extra whitespace
  const clean = raw
    .replace(/^\s*[-*•]\s+/gm, '')
    .replace(/\*\*/g, '')
    .replace(/\n+/g, ' ')
    // The API can return entities ("&amp;"); they must not reach the page as text.
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (clean.length <= maxLen) return clean;
  // Cut at a word boundary so the preview never ends mid-word.
  const cut = clean.slice(0, maxLen);
  const lastSpace = cut.lastIndexOf(' ');
  return `${cut.slice(0, lastSpace > maxLen * 0.6 ? lastSpace : maxLen).trimEnd()}…`;
}

// Periods arrive from the API and may contain en-dashes; only plain hyphens
// are allowed to reach the page.
function normalizePeriod(period: string): string {
  return period.replace(/[\u2013\u2014]/g, '-');
}

/**
 * "2021 to now" style label computed from every period string. Falls back to
 * the latest role's period when no year can be parsed from the data.
 */
function yearSpanLabel(items: ExperienceResponse[]): string {
  const years: number[] = [];
  let isOpenEnded = false;

  for (const item of items) {
    if (item.is_current || /current|present|now/i.test(item.period)) isOpenEnded = true;
    const matches = item.period?.match(/\d{4}/g);
    if (matches) years.push(...matches.map(Number));
  }

  if (years.length === 0) {
    const fallback = items[0]?.period?.trim();
    return fallback ? normalizePeriod(fallback) : '';
  }

  const start = Math.min(...years);
  const end = isOpenEnded ? 'now' : Math.max(...years);
  return start === end ? `${start}` : `${start} to ${end}`;
}

const Experience = () => {
  const { data: experienceData, loading, error, retry } = useApiData<ExperienceResponse[]>(() => apiService.getExperience());
  const experience = experienceData ?? [];
  const [selectedExperience, setSelectedExperience] = useState<ExperienceResponse | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const handleOpen = (item: ExperienceResponse) => {
    setSelectedExperience(item);
    setIsModalOpen(true);
  };
  const handleClose = () => {
    setIsModalOpen(false);
    setSelectedExperience(null);
  };

  const spanLabel = yearSpanLabel(experience);
  // One-line location note: the first role that carries a location.
  const locationNote = experience.find((item) => item.location?.trim())?.location?.trim() ?? '';

  return (
    <section id="experience" className="relative overflow-clip bg-zinc-50 py-24 md:py-32">
      <SectionBackdrop variant="nodes" />
      <div className="container relative z-10 mx-auto px-4 sm:px-6 lg:px-8">

        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="mb-14 md:mb-20"
        >
          <h2 className="text-3xl md:text-5xl font-semibold tracking-tight text-zinc-900">
            Work Experience
          </h2>
          <p className="mt-4 max-w-[60ch] text-zinc-600">
            A running log of the teams I have joined and what I shipped with them.
          </p>
        </motion.div>

        {loading ? (
          <div aria-hidden className="space-y-8">
            {[0, 1, 2].map((row) => (
              <div key={row} className="flex items-start gap-4 border-t border-zinc-200 pt-8">
                <div className="h-10 w-10 shrink-0 animate-pulse rounded-lg bg-zinc-200" />
                <div className="w-full space-y-3">
                  <div className="h-6 w-48 animate-pulse rounded bg-zinc-200" />
                  <div className="h-4 w-64 animate-pulse rounded bg-zinc-100" />
                  <div className="h-3 w-full max-w-xl animate-pulse rounded bg-zinc-100" />
                  <div className="h-3 w-full max-w-md animate-pulse rounded bg-zinc-100" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div>
            <p className="text-sm text-zinc-500">Experience could not be loaded right now.</p>
            <button
              type="button"
              onClick={retry}
              className="mt-4 rounded-lg border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-50 hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900/20"
            >
              Try again
            </button>
          </div>
        ) : experience.length > 0 ? (
          // The list mounts after the fetch resolves, so it carries its own
          // scroll reveal instead of relying on the header's.
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            className="grid grid-cols-1 gap-10 lg:grid-cols-4 lg:gap-16"
          >
            {/* Sticky summary: years covered and where */}
            <div>
              <div className="lg:sticky lg:top-28">
                {spanLabel && (
                  <p className="text-xl font-semibold tracking-tight text-zinc-900 tabular-nums">
                    {spanLabel}
                  </p>
                )}
                {locationNote && (
                  <p className="mt-2 text-sm text-zinc-500">{locationNote}</p>
                )}
              </div>
            </div>

            {/* Roles */}
            <div className="lg:col-span-3">
              <div className="divide-y divide-zinc-200 border-t border-zinc-200">
                {experience.map((item) => (
                  <article key={item.id} className="py-8">
                    <div className="flex items-start gap-4">
                      {item.company_logo_url ? (
                        <Image
                          src={item.company_logo_url}
                          alt={item.company}
                          width={40}
                          height={40}
                          className="h-10 w-10 shrink-0 rounded-lg object-contain"
                        />
                      ) : null}

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                          <h3 className="text-xl md:text-2xl font-semibold tracking-tight text-zinc-900">
                            {item.company}
                          </h3>
                          {item.is_current && (
                            <span className="text-sm font-medium text-emerald-600">Current</span>
                          )}
                        </div>

                        <p className="mt-1 text-zinc-600">{item.title}</p>

                        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-zinc-500 tabular-nums">
                          <span>{normalizePeriod(item.period)}</span>
                          {item.location ? <span>{item.location}</span> : null}
                          {roleMeta(item) ? <span>{roleMeta(item)}</span> : null}
                        </div>

                        {item.description ? (
                          <p className="mt-3 line-clamp-2 max-w-prose text-sm leading-relaxed text-zinc-600">
                            {descriptionPreview(item.description)}
                          </p>
                        ) : null}

                        <button
                          type="button"
                          onClick={() => handleOpen(item)}
                          aria-haspopup="dialog"
                          className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-50 hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900/20"
                        >
                          View details
                          <ChevronRight className="h-4 w-4" aria-hidden />
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </motion.div>
        ) : (
          <p className="text-sm text-zinc-500">Experience will appear here soon.</p>
        )}
      </div>

      {selectedExperience && (
        <ExperienceModal
          open={isModalOpen}
          onClose={handleClose}
          experience={selectedExperience}
        />
      )}
    </section>
  );
};

export default Experience;
