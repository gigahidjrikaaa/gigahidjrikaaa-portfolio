// src/components/CertificateModal.tsx
'use client';

import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { createPortal } from 'react-dom';
import { X, BadgeCheck, Calendar, Hash, ArrowUpRight } from 'lucide-react';
import { CertificateResponse } from '@/services/api';
import {
  deriveCredentialStatus,
  getCertificateTypeLabel,
  getCredentialStatusLabel,
} from '@/lib/certificateMeta';
import { decodeEntities, isRenderableImage } from '@/lib/text';
import { EASE_OUT } from '@/lib/motion';

type CertificateModalProps = {
  open: boolean;
  onClose: () => void;
  certificate: CertificateResponse;
};

const overlayVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: 0.22 } },
  exit: { opacity: 0, transition: { duration: 0.18 } },
};

const modalVariants = {
  hidden: { opacity: 0, y: 28 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.3, ease: EASE_OUT } },
  exit: { opacity: 0, y: 20, transition: { duration: 0.2 } },
};

const CertificateModal: React.FC<CertificateModalProps> = ({ open, onClose, certificate }) => {
  const [mounted, setMounted] = useState(false);
  const resolvedStatus = deriveCredentialStatus(certificate);
  const title = decodeEntities(certificate.title);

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

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[9999] flex items-end justify-center sm:items-center sm:p-4 md:p-6"
          initial="hidden"
          animate="visible"
          exit="exit"
        >
          {/* Overlay */}
          <motion.div
            variants={overlayVariants}
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={onClose}
          />

          {/* Modal */}
          <motion.div
            variants={modalVariants}
            className="relative flex w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl"
            style={{ maxHeight: 'min(92vh, 820px)' }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* ── CERTIFICATE IMAGE (hero) ───────────────────────────── */}
            <div className="relative w-full shrink-0 overflow-hidden bg-zinc-100" style={{ aspectRatio: '4/3' }}>
              {isRenderableImage(certificate.image_url) ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={certificate.image_url}
                  alt={title}
                  className="h-full w-full object-contain"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center">
                  <BadgeCheck className="h-24 w-24 text-zinc-300" aria-hidden />
                </div>
              )}

              {/* Close */}
              <button
                onClick={onClose}
                aria-label="Close"
                className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur-sm transition hover:bg-black/60"
              >
                <X className="h-4 w-4" aria-hidden />
              </button>
            </div>

            {/* ── SCROLLABLE BODY ───────────────────────────────────── */}
            <div className="flex-1 overflow-y-auto">
              {/* Header info */}
              <div className="border-b border-zinc-100 px-6 py-5">
                <h2 className="text-lg font-semibold leading-tight tracking-tight text-zinc-900 sm:text-xl">
                  {title}
                </h2>
                {certificate.issuer && (
                  <p className="mt-1 text-sm font-medium text-zinc-500">
                    Issued by {decodeEntities(certificate.issuer)}
                  </p>
                )}

                <div className="mt-3 flex flex-wrap gap-2">
                  {certificate.certificate_type ? (
                    <span className="rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1 text-xs font-medium text-zinc-600">
                      {getCertificateTypeLabel(certificate.certificate_type, certificate.custom_type_label)}
                    </span>
                  ) : null}
                  <span
                    className={`rounded-full border px-3 py-1 text-xs font-medium ${
                      resolvedStatus === 'active'
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        : 'border-zinc-200 bg-zinc-50 text-zinc-600'
                    }`}
                  >
                    {getCredentialStatusLabel(resolvedStatus)}
                  </span>
                </div>

                {/* Meta chips */}
                <div className="mt-3 flex flex-wrap gap-2">
                  {certificate.issue_date && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-zinc-100 px-3 py-1.5 text-xs font-medium text-zinc-600">
                      <Calendar className="h-3.5 w-3.5" aria-hidden />
                      {certificate.issue_date}
                    </span>
                  )}
                  {certificate.expiry_date && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-zinc-100 px-3 py-1.5 text-xs font-medium text-zinc-600">
                      <Calendar className="h-3.5 w-3.5" aria-hidden />
                      Expires {certificate.expiry_date}
                    </span>
                  )}
                  {certificate.credential_id && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-zinc-100 px-3 py-1.5 text-xs font-medium text-zinc-600">
                      <Hash className="h-3.5 w-3.5" aria-hidden />
                      {certificate.credential_id}
                    </span>
                  )}
                  {certificate.level && (
                    <span className="inline-flex items-center rounded-full bg-zinc-100 px-3 py-1.5 text-xs font-medium text-zinc-600">
                      Level: {decodeEntities(certificate.level)}
                    </span>
                  )}
                  {certificate.result && (
                    <span className="inline-flex items-center rounded-full bg-zinc-100 px-3 py-1.5 text-xs font-medium text-zinc-600">
                      Result: {decodeEntities(certificate.result)}
                    </span>
                  )}
                </div>

                {(certificate.specialization || certificate.authority || certificate.region || certificate.learning_hours) && (
                  <div className="mt-3 grid grid-cols-1 gap-2 text-xs text-zinc-600 sm:grid-cols-2">
                    {certificate.specialization ? (
                      <p>
                        <span className="font-semibold">Specialization:</span> {decodeEntities(certificate.specialization)}
                      </p>
                    ) : null}
                    {certificate.authority ? (
                      <p>
                        <span className="font-semibold">Authority:</span> {decodeEntities(certificate.authority)}
                      </p>
                    ) : null}
                    {certificate.region ? (
                      <p>
                        <span className="font-semibold">Region:</span> {decodeEntities(certificate.region)}
                      </p>
                    ) : null}
                    {certificate.learning_hours ? (
                      <p>
                        <span className="font-semibold">Learning hours:</span> {certificate.learning_hours}
                      </p>
                    ) : null}
                  </div>
                )}
              </div>

              {/* Description + CTA */}
              <div className="space-y-4 px-6 py-5">
                {certificate.description && (
                  <div>
                    <h3 className="mb-2 text-sm font-semibold text-zinc-500">
                      About this credential
                    </h3>
                    <p className="text-sm leading-relaxed text-zinc-600">
                      {decodeEntities(certificate.description)}
                    </p>
                  </div>
                )}

                {certificate.skills ? (
                  <div>
                    <h3 className="mb-2 text-sm font-semibold text-zinc-500">
                      Skills
                    </h3>
                    <p className="text-sm leading-relaxed text-zinc-600">
                      {decodeEntities(certificate.skills)}
                    </p>
                  </div>
                ) : null}

                {certificate.custom_details ? (
                  <div>
                    <h3 className="mb-2 text-sm font-semibold text-zinc-500">
                      Additional details
                    </h3>
                    <p className="text-sm leading-relaxed text-zinc-600">
                      {decodeEntities(certificate.custom_details)}
                    </p>
                  </div>
                ) : null}

                {certificate.credential_url && (
                  <a
                    href={certificate.credential_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-lg bg-zinc-900 px-5 py-3 text-sm font-semibold text-white transition hover:bg-zinc-800"
                  >
                    <BadgeCheck className="h-4 w-4" aria-hidden />
                    View credential
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
                  </a>
                )}
              </div>
            </div>

            {/* Footer */}
            <div className="shrink-0 border-t border-zinc-100 px-6 py-4">
              <button
                onClick={onClose}
                className="w-full rounded-lg bg-zinc-100 px-6 py-2.5 text-sm font-semibold text-zinc-700 transition hover:bg-zinc-200"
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

export default CertificateModal;
