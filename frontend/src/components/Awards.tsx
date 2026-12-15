// src/components/Awards.tsx
"use client";

import { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowUpRight, ChevronRight } from 'lucide-react';
import { apiService, AwardResponse } from '@/services/api';
import AwardModal from './AwardModal';
import LoadingAnimation from '@/components/ui/LoadingAnimation';
import ErrorState from '@/components/ui/ErrorState';
import { useApiData } from '@/hooks/useApiData';
import { EASE_OUT } from '@/lib/motion';
import { decodeEntities, isRenderableImage } from '@/lib/text';
import SectionBackdrop from '@/components/SectionBackdrop';

const copy = {
  title: 'Awards',
  subtitle: 'A shortlist of competitions, programs, and milestones that mark the work I am most proud of.',
  loading: 'Loading awards...',
  empty: 'Awards will appear here soon.',
};

const Awards = () => {
  const { data: awardsData, loading, error, retry } = useApiData<AwardResponse[]>(() => apiService.getAwards());
  const awards = awardsData ?? [];
  const [selectedAward, setSelectedAward] = useState<AwardResponse | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const handleAwardClick = (award: AwardResponse) => {
    setSelectedAward(award);
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setSelectedAward(null);
  };

  return (
    <section id="awards" className="relative overflow-clip bg-white py-24 md:py-32">
      <SectionBackdrop variant="ledger" />
      <div className="container relative z-10 mx-auto px-4 sm:px-6 lg:px-8">

        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5, ease: EASE_OUT }}
          className="mb-14 md:mb-20"
        >
          <h2 className="text-3xl md:text-5xl font-semibold tracking-tight text-zinc-900">
            {copy.title}
          </h2>
          <p className="mt-4 max-w-[60ch] text-zinc-600 leading-relaxed">{copy.subtitle}</p>
        </motion.div>

        {loading ? (
          <LoadingAnimation label={copy.loading} />
        ) : error ? (
          <ErrorState
            title="Awards couldn't load"
            message={error}
            onRetry={retry}
          />
        ) : awards.length > 0 ? (
          // The list mounts after the fetch resolves, so it carries its own
          // scroll reveal instead of relying on the header's.
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5, ease: EASE_OUT }}
            className="divide-y divide-zinc-200 border-t border-zinc-200"
          >
            {awards.map((award) => {
              const title = decodeEntities(award.title);
              const description = decodeEntities(award.description);
              const hasImage = isRenderableImage(award.image_url);

              return (
                <article
                  key={award.id}
                  className="group cursor-pointer py-8"
                  onClick={() => handleAwardClick(award)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => e.key === 'Enter' && handleAwardClick(award)}
                >
                  <div className="flex items-start gap-4 sm:gap-6">
                    {hasImage ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={award.image_url}
                        alt={title}
                        className="h-12 w-12 shrink-0 rounded-lg object-contain"
                      />
                    ) : null}

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                        <h3 className="text-xl md:text-2xl font-semibold tracking-tight text-zinc-900">
                          {title}
                        </h3>
                        {award.award_date && (
                          <span className="text-sm text-zinc-500 tabular-nums">
                            {award.award_date}
                          </span>
                        )}
                      </div>

                      {award.issuer && (
                        <p className="mt-1 text-sm text-zinc-500">
                          {decodeEntities(award.issuer)}
                        </p>
                      )}

                      {description && (
                        <p className="mt-3 max-w-prose text-sm leading-relaxed text-zinc-600">
                          {description}
                        </p>
                      )}

                      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
                        <span className="inline-flex items-center gap-1.5 text-sm font-medium text-zinc-400 transition-colors group-hover:text-zinc-700">
                          View details
                          <ChevronRight className="h-4 w-4" aria-hidden />
                        </span>
                        {award.credential_url ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              window.open(award.credential_url, '_blank');
                            }}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-50 hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900/20"
                          >
                            View credential
                            <ArrowUpRight className="h-4 w-4" aria-hidden />
                          </button>
                        ) : null}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </motion.div>
        ) : (
          <p className="text-sm text-zinc-500">{copy.empty}</p>
        )}
      </div>

      {/* Award Modal */}
      {selectedAward && (
        <AwardModal
          open={isModalOpen}
          onClose={handleCloseModal}
          award={selectedAward}
        />
      )}
    </section>
  );
};

export default Awards;
