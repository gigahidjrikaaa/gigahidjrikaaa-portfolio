// src/components/Certificates.tsx
"use client";

import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowUpRight } from 'lucide-react';
import { apiService, CertificateResponse } from '@/services/api';
import LoadingAnimation from '@/components/ui/LoadingAnimation';
import ErrorState from '@/components/ui/ErrorState';
import { useApiData } from '@/hooks/useApiData';
import { EASE_OUT } from '@/lib/motion';
import {
  deriveCredentialStatus,
  getCertificateTypeLabel,
  getCredentialStatusLabel,
} from '@/lib/certificateMeta';
import { decodeEntities } from '@/lib/text';
import CertificateModal from './CertificateModal';
import SectionBackdrop from '@/components/SectionBackdrop';

const statusOrder: Record<string, number> = {
  active: 0,
  does_not_expire: 1,
  in_progress: 2,
  expired: 3,
};

const copy = {
  title: 'Certificates',
  subtitle: 'Credentials with their issuer, level and result, kept current and verifiable where a link exists.',
  filterAll: 'All types',
  loading: 'Loading certifications...',
  empty: 'Certifications coming soon.',
};

const Certificates = () => {
  const { data: certificatesData, loading, error, retry } = useApiData<CertificateResponse[]>(() => apiService.getCertificates());
  const certificates = useMemo(() => certificatesData ?? [], [certificatesData]);
  const [activeTypeFilter, setActiveTypeFilter] = useState<string>('all');
  const [selectedCertificate, setSelectedCertificate] = useState<CertificateResponse | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const typeFilters = useMemo(
    () => ['all', ...Array.from(new Set(certificates.map((item) => item.certificate_type || 'technical')))],
    [certificates]
  );

  useEffect(() => {
    if (activeTypeFilter === 'all') {
      return;
    }

    if (!typeFilters.includes(activeTypeFilter)) {
      setActiveTypeFilter('all');
    }
  }, [activeTypeFilter, typeFilters]);

  const filteredCertificates = useMemo(() => {
    return certificates
      .filter((item) => activeTypeFilter === 'all' || item.certificate_type === activeTypeFilter)
      .sort((a, b) => {
        const aStatus = deriveCredentialStatus(a);
        const bStatus = deriveCredentialStatus(b);
        const byStatus = (statusOrder[aStatus] ?? 99) - (statusOrder[bStatus] ?? 99);

        if (byStatus !== 0) {
          return byStatus;
        }

        return (a.display_order || 0) - (b.display_order || 0);
      });
  }, [certificates, activeTypeFilter]);

  const handleCertificateClick = (cert: CertificateResponse) => {
    setSelectedCertificate(cert);
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setSelectedCertificate(null);
  };

  return (
    <section id="certificates" className="relative overflow-clip bg-zinc-50 py-24 md:py-32">
      <SectionBackdrop variant="dots" />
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

        {!loading && typeFilters.length > 1 ? (
          <div className="mb-10 flex flex-wrap items-center gap-2">
            {typeFilters.map((typeValue) => {
              const isActive = activeTypeFilter === typeValue;
              const label = typeValue === 'all' ? copy.filterAll : getCertificateTypeLabel(typeValue);

              return (
                <button
                  key={typeValue}
                  type="button"
                  onClick={() => setActiveTypeFilter(typeValue)}
                  className={`rounded-full border px-4 py-1.5 text-xs font-semibold transition ${
                    isActive
                      ? 'border-zinc-900 bg-zinc-900 text-white'
                      : 'border-zinc-200 bg-white text-zinc-600 hover:border-zinc-400 hover:text-zinc-900'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        ) : null}

        {loading ? (
          <LoadingAnimation label={copy.loading} />
        ) : error ? (
          <ErrorState
            title="Certifications couldn't load"
            message={error}
            onRetry={retry}
          />
        ) : filteredCertificates.length > 0 ? (
          // The list mounts after the fetch resolves, so it carries its own
          // scroll reveal instead of relying on the header's.
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5, ease: EASE_OUT }}
            className="divide-y divide-zinc-200 border-t border-zinc-200"
          >
            {filteredCertificates.map((cert) => {
              const resolvedStatus = deriveCredentialStatus(cert);
              const statusLabel = getCredentialStatusLabel(resolvedStatus);
              const title = decodeEntities(cert.title);
              const issuer = decodeEntities(cert.issuer);

              return (
                <article
                  key={cert.id}
                  className="group cursor-pointer py-8"
                  onClick={() => handleCertificateClick(cert)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => e.key === 'Enter' && handleCertificateClick(cert)}
                >
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:gap-10">
                    {/* Title block */}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                        <h3 className="text-xl md:text-2xl font-semibold tracking-tight text-zinc-900">
                          {title}
                        </h3>
                        {statusLabel ? (
                          <span
                            className={`text-sm font-medium ${
                              resolvedStatus === 'active' ? 'text-emerald-600' : 'text-zinc-500'
                            }`}
                          >
                            {statusLabel}
                          </span>
                        ) : null}
                      </div>

                      <p className="mt-1 text-sm text-zinc-500">
                        {issuer || 'Independent issuer'}
                        {cert.certificate_type
                          ? `, ${getCertificateTypeLabel(cert.certificate_type, cert.custom_type_label)}`
                          : ''}
                      </p>

                      {cert.specialization ? (
                        <p className="mt-2 max-w-prose text-sm leading-relaxed text-zinc-600">
                          {decodeEntities(cert.specialization)}
                        </p>
                      ) : null}
                    </div>

                    {/* Meta + credential link */}
                    <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-zinc-500 lg:justify-end lg:text-right">
                      {cert.level ? <span>{decodeEntities(cert.level)}</span> : null}
                      {cert.result ? <span>{decodeEntities(cert.result)}</span> : null}
                      {cert.issue_date ? (
                        <span className="tabular-nums">Issued {cert.issue_date}</span>
                      ) : null}
                      {cert.credential_url ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            window.open(cert.credential_url, '_blank');
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-4 py-2 font-medium text-zinc-700 transition-colors hover:bg-zinc-50 hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900/20"
                        >
                          View credential
                          <ArrowUpRight className="h-4 w-4" aria-hidden />
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 font-medium text-zinc-400 transition-colors group-hover:text-zinc-700">
                          View details
                          <ArrowUpRight className="h-4 w-4" aria-hidden />
                        </span>
                      )}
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

      {selectedCertificate && (
        <CertificateModal open={isModalOpen} onClose={handleCloseModal} certificate={selectedCertificate} />
      )}
    </section>
  );
};

export default Certificates;
