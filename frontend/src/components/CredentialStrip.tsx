// src/components/CredentialStrip.tsx
"use client";

import Link from 'next/link';
import { motion } from 'framer-motion';
import { ArrowUpRight } from 'lucide-react';
import { apiService, CertificateResponse } from '@/services/api';
import { useApiData } from '@/hooks/useApiData';
import SectionBackdrop from '@/components/SectionBackdrop';

const MAX_ROWS = 4;

/** "2026-02-02" -> "2026"; empty string when no year can be found. */
const issueYear = (issueDate?: string) => issueDate?.match(/\d{4}/)?.[0] ?? '';

const CredentialStrip = () => {
  const { data, error, retry } = useApiData<CertificateResponse[]>(() =>
    apiService.getCertificates(),
  );
  const certificates = (data ?? []).slice(0, MAX_ROWS);

  // Quiet failure with a way back in, matching the other homepage sections.
  if (error && certificates.length === 0) {
    return (
      <section aria-label="Certificates" className="relative overflow-clip bg-white pb-24 md:pb-32">
        <SectionBackdrop variant="ledger" />
        <div className="container relative z-10 mx-auto px-4 sm:px-6 lg:px-8">
          <p className="text-sm text-zinc-500">
            Certificates could not be loaded right now.
          </p>
          <button
            type="button"
            onClick={retry}
            className="mt-4 rounded-lg border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-50 hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900/20"
          >
            Try again
          </button>
        </div>
      </section>
    );
  }

  // While loading or when the API returns zero certificates the strip stays
  // completely silent so it never flashes an empty ledger under Education.
  if (certificates.length === 0) return null;

  return (
    <section id="certificates" className="relative overflow-clip bg-white pb-24 md:pb-32">
      <SectionBackdrop variant="ledger" />
      <div className="container relative z-10 mx-auto px-4 sm:px-6 lg:px-8">

        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="mb-10 md:mb-12"
        >
          <h2 className="text-3xl md:text-5xl font-semibold tracking-tight text-zinc-900">
            Certificates
          </h2>
          <p className="mt-4 max-w-[60ch] text-zinc-600">
            Language scores and professional certificates with their issuers and results.
          </p>
        </motion.div>

        {/* The ledger mounts after the fetch resolves, so it carries its own
            scroll reveal instead of relying on the header's. */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        >
          <ul className="divide-y divide-zinc-200 border-y border-zinc-200">
            {certificates.map((item) => {
              const year = issueYear(item.issue_date);
              const credentialUrl = item.credential_url?.trim() ?? '';
              return (
                <li
                  key={item.id}
                  className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 py-5"
                >
                  <div className="min-w-0">
                    <h3 className="text-base font-medium text-zinc-900">{item.title}</h3>
                    {item.issuer?.trim() ? (
                      <p className="mt-0.5 text-sm text-zinc-500">{item.issuer}</p>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-sm text-zinc-600 tabular-nums">
                    {item.level?.trim() ? <span>{item.level}</span> : null}
                    {item.result?.trim() ? <span>{item.result}</span> : null}
                    {year ? <span className="text-zinc-400">{year}</span> : null}
                    {credentialUrl ? (
                      <a
                        href={credentialUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-zinc-900 underline-offset-4 transition-colors hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900/20"
                      >
                        View credential
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
                      </a>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>

          <Link
            href="/credentials"
            className="mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-zinc-900 underline-offset-4 transition-colors hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900/20"
          >
            See all credentials
            <ArrowUpRight className="h-4 w-4" aria-hidden />
          </Link>
        </motion.div>
      </div>
    </section>
  );
};

export default CredentialStrip;
