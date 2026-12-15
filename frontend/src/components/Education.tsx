// src/components/Education.tsx
"use client";

import { useState } from 'react';
import Image from 'next/image';
import { motion } from 'framer-motion';
import { MapPin, ArrowUpRight } from 'lucide-react';
import { apiService, EducationResponse } from '@/services/api';
import LoadingAnimation from '@/components/ui/LoadingAnimation';
import ErrorState from '@/components/ui/ErrorState';
import { useApiData } from '@/hooks/useApiData';
import EducationModal from './EducationModal';
import SectionBackdrop from '@/components/SectionBackdrop';

/** Period strings may arrive with en/em dashes; render them as plain prose. */
const formatPeriod = (period: string) => period.replace(/\s*[–—]\s*/g, ' to ');

const Education = () => {
  const { data: educationData, loading, error, retry } = useApiData<EducationResponse[]>(() => apiService.getEducation());
  const education = educationData ?? [];
  const [selected, setSelected] = useState<EducationResponse | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  const open = (item: EducationResponse) => { setSelected(item); setModalOpen(true); };
  const close = () => { setModalOpen(false); setSelected(null); };

  return (
    <section id="education" className="relative overflow-clip bg-white py-24 md:py-32">
      <SectionBackdrop variant="ledger" />
      <div className="container relative z-10 mx-auto px-4 sm:px-6 lg:px-8">

        {/* ── Header ─────────────────────────────────────────────── */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="mb-14 relative z-10"
        >
          <h2 className="text-3xl md:text-5xl font-semibold tracking-tight text-zinc-900">
            Education
          </h2>
          <p className="mt-4 max-w-[60ch] text-zinc-600 leading-relaxed">
            Formal training that strengthened my fundamentals in software engineering, systems thinking, and product execution.
          </p>
        </motion.div>

        {/* ── Cards ──────────────────────────────────────────────── */}
        {loading ? (
          <LoadingAnimation label="Loading education…" />
        ) : error ? (
          <ErrorState
            title="Education couldn't load"
            message={error}
            onRetry={retry}
          />
        ) : education.length > 0 ? (
          <div className="grid gap-5 sm:grid-cols-2">
            {education.map((item, idx) => (
              <motion.button
                key={item.id}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.1 }}
                transition={{ duration: 0.45, delay: idx * 0.08, ease: [0.22, 1, 0.36, 1] }}
                onClick={() => open(item)}
                className="group w-full overflow-hidden rounded-2xl text-left shadow-sm ring-1 ring-zinc-200/80 transition-shadow duration-200 hover:shadow-xl hover:shadow-black/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900/30"
              >
                {/* ── Banner (background image or gradient) ── */}
                <div className="relative h-44 overflow-hidden">
                  {item.institution_background_url ? (
                    <Image
                      src={item.institution_background_url}
                      alt={`${item.institution} campus`}
                      fill
                      className="object-cover transition-transform duration-500 group-hover:scale-105"
                      sizes="(max-width: 640px) 100vw, 50vw"
                      quality={85}
                    />
                  ) : (
                    <div
                      className="h-full w-full bg-zinc-800 transition-transform duration-500 group-hover:scale-105"
                    />
                  )}

                  {/* Darkening overlay */}
                  <div className="absolute inset-0 bg-black/45 transition-opacity duration-200 group-hover:bg-black/55" />

                  {/* Logo */}
                  {item.institution_logo_url && (
                    <div className="absolute inset-0 flex items-center justify-center">
                      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/10 p-2 ring-1 ring-white/25 backdrop-blur-md">
                        <Image
                          src={item.institution_logo_url}
                          alt={item.institution}
                          width={48}
                          height={48}
                          className="object-contain drop-shadow-md"
                          unoptimized
                        />
                      </div>
                    </div>
                  )}

                  {/* Institution name overlay at bottom of banner */}
                  <div className="absolute inset-x-0 bottom-0 bg-black/55 px-5 pb-3 pt-8">
                    <p className="truncate text-sm font-semibold text-white">{item.institution}</p>
                  </div>
                </div>

                {/* ── Content ─────────────────────────────────── */}
                <div className="bg-white px-5 pb-5 pt-4">
                  <p className="text-xs font-medium text-zinc-400">
                    {formatPeriod(item.period)}
                  </p>
                  <h3 className="mt-1 text-base font-semibold leading-snug text-zinc-900 sm:text-lg">
                    {item.degree}
                  </h3>

                  {/* Meta row */}
                  <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5">
                    {item.is_current && (
                      <span className="text-xs font-medium text-emerald-600">
                        Now
                      </span>
                    )}
                    {item.location && (
                      <span className="flex items-center gap-1 text-xs text-zinc-400">
                        <MapPin className="h-3 w-3 flex-shrink-0" />
                        {item.location}
                      </span>
                    )}
                    {item.gpa && (
                      <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-[11px] font-semibold text-zinc-600">
                        GPA {item.gpa}
                      </span>
                    )}
                  </div>

                  {/* View details */}
                  <div className="mt-4 flex items-center gap-1 text-xs font-medium text-zinc-400 transition-colors duration-150 group-hover:text-zinc-700">
                    View details
                    <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </div>
                </div>
              </motion.button>
            ))}
          </div>
        ) : (
          <p className="text-center text-zinc-400">Education details coming soon.</p>
        )}
      </div>

      {selected && (
        <EducationModal open={modalOpen} onClose={close} education={selected} />
      )}
    </section>
  );
};

export default Education;
