"use client";

import { deleteConfirmation, useConfirm } from "@/components/admin/ConfirmProvider";
import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import { GripVertical, Plus, Search } from "lucide-react";
import Tooltip from "@/components/ui/tooltip";
import { useToast } from "@/components/ui/toast";
import { inputClass } from "@/components/admin/form/styles";
import { adminApi, CertificateBase, CertificateResponse } from "@/services/api";
import {
  deriveCredentialStatus,
  getCertificateTypeBadgeClassName,
  getCertificateTypeLabel,
  getCredentialStatusBadgeClassName,
  getCredentialStatusLabel,
} from "@/lib/certificateMeta";
import CertificateForm from "./CertificateForm";
import { saveErrorDescription } from "@/lib/saveError";

const copy = {
  title: "Certificates",
  subtitle: "Credentials with type-aware details, in the order they appear on the site.",
  add: "Add certificate",
  searchPlaceholder: "Search certificates and issuers",
};

const primaryButtonClass =
  "inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white transition hover:bg-slate-800";

const editTextButtonClass =
  "rounded-lg px-2 py-1 text-sm font-medium text-slate-600 transition hover:text-slate-900";

const deleteTextButtonClass =
  "rounded-lg px-2 py-1 text-sm font-medium text-slate-500 transition hover:text-rose-600";

const CertificatesManagement = () => {
  const [certificates, setCertificates] = useState<CertificateResponse[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selected, setSelected] = useState<CertificateResponse | null>(null);
  const [orderedCertificates, setOrderedCertificates] = useState<CertificateResponse[]>([]);
  const [draggedId, setDraggedId] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const { toast } = useToast();

  const fetchCertificates = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const data = await adminApi.getCertificates();
      setCertificates(data);
    } catch (error) {
      console.error("Failed to fetch certificates", error);
      setLoadError("Couldn't load certificates.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchCertificates();
  }, [fetchCertificates]);

  useEffect(() => {
    setOrderedCertificates(certificates);
  }, [certificates]);

  const openAddForm = () => {
    setSelected(null);
    setIsModalOpen(true);
  };

  const handleSave = async (payload: CertificateBase) => {
    try {
      if (selected) {
        const updated = await adminApi.updateCertificate(selected.id, payload);
        setCertificates((prev) => prev.map((item) => (item.id === selected.id ? updated : item)));
        toast({
          title: "Certificate updated",
          description: "Certificate saved successfully.",
          variant: "success",
        });
      } else {
        const created = await adminApi.createCertificate({
          ...payload,
          display_order: orderedCertificates.length,
        });
        setCertificates((prev) => [...prev, created]);
        toast({
          title: "Certificate added",
          description: "New certificate created.",
          variant: "success",
        });
      }
      setIsModalOpen(false);
      setSelected(null);
    } catch (error) {
      console.error("Failed to save certificate", error);
      toast({
        title: "Unable to save certificate",
        description: saveErrorDescription(error),
        variant: "error",
      });
    }
  };

  const confirmDialog = useConfirm();

  const handleDelete = async (id: number) => {
    if (!(await confirmDialog(deleteConfirmation("certificate")))) return;
    try {
      await adminApi.deleteCertificate(id);
      setCertificates((prev) => prev.filter((item) => item.id !== id));
      toast({
        title: "Certificate deleted",
        description: "The certificate has been removed.",
        variant: "success",
      });
    } catch (error) {
      console.error("Failed to delete certificate", error);
      toast({
        title: "Unable to delete certificate",
        description: "Please try again in a moment.",
        variant: "error",
      });
    }
  };

  const persistOrder = async (nextItems: CertificateResponse[]) => {
    setOrderedCertificates(nextItems);
    try {
      await Promise.all(
        nextItems.map((item, index) => adminApi.updateCertificate(item.id, { display_order: index }))
      );
      toast({
        title: "Certificate order updated",
        description: "Display order has been saved.",
        variant: "success",
      });
    } catch (error) {
      console.error("Failed to reorder certificates", error);
      toast({
        title: "Unable to reorder certificates",
        description: "Please try again.",
        variant: "error",
      });
    }
  };

  const handleDrop = (targetId: number) => {
    if (draggedId === null || draggedId === targetId) return;
    const currentIndex = orderedCertificates.findIndex((item) => item.id === draggedId);
    const targetIndex = orderedCertificates.findIndex((item) => item.id === targetId);
    if (currentIndex === -1 || targetIndex === -1) return;
    const next = [...orderedCertificates];
    const [moved] = next.splice(currentIndex, 1);
    next.splice(targetIndex, 0, moved);
    persistOrder(next).catch(() => null);
    setDraggedId(null);
  };

  const normalizedQuery = query.trim().toLowerCase();
  const visibleCertificates = normalizedQuery
    ? orderedCertificates.filter((certificate) =>
        `${certificate.title} ${certificate.issuer ?? ""}`.toLowerCase().includes(normalizedQuery)
      )
    : orderedCertificates;

  const renderRow = (certificate: CertificateResponse) => {
    const resolvedStatus = deriveCredentialStatus(certificate);
    const metaParts = [certificate.issuer || "Unknown issuer"];
    if (certificate.issue_date) metaParts.push(`Issued ${certificate.issue_date}`);
    if (certificate.expiry_date) metaParts.push(`Expires ${certificate.expiry_date}`);
    if (certificate.specialization) metaParts.push(certificate.specialization);

    return (
      <li
        key={certificate.id}
        className="flex items-center gap-3 px-5 py-3"
        draggable={!normalizedQuery}
        onDragStart={() => setDraggedId(certificate.id)}
        onDragOver={(event) => event.preventDefault()}
        onDrop={() => handleDrop(certificate.id)}
      >
        {!normalizedQuery ? (
          <Tooltip content="Drag to reorder">
            <span className="cursor-grab text-slate-300">
              <GripVertical className="h-4 w-4" aria-hidden />
            </span>
          </Tooltip>
        ) : null}
        {certificate.image_url ? (
          <Image
            src={certificate.image_url}
            alt={certificate.title}
            width={40}
            height={40}
            unoptimized
            className="h-10 w-10 rounded-lg object-cover"
          />
        ) : (
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-sm font-semibold text-slate-500">
            {(certificate.title || "?").slice(0, 1).toUpperCase()}
          </span>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="truncate text-sm font-medium text-slate-900">{certificate.title}</p>
            <span
              className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${getCertificateTypeBadgeClassName(
                certificate.certificate_type
              )}`}
            >
              {getCertificateTypeLabel(certificate.certificate_type, certificate.custom_type_label)}
            </span>
            <span
              className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${getCredentialStatusBadgeClassName(
                resolvedStatus
              )}`}
            >
              {getCredentialStatusLabel(resolvedStatus)}
            </span>
          </div>
          <p className="mt-0.5 truncate text-xs text-slate-500">{metaParts.join(" · ")}</p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            className={editTextButtonClass}
            onClick={() => {
              setSelected(certificate);
              setIsModalOpen(true);
            }}
          >
            Edit
          </button>
          <button type="button" className={deleteTextButtonClass} onClick={() => handleDelete(certificate.id)}>
            Delete
          </button>
        </div>
      </li>
    );
  };

  return (
    <section className="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-slate-900">{copy.title}</h2>
          <p className="mt-0.5 text-sm text-slate-500">{copy.subtitle}</p>
        </div>
        <button type="button" className={primaryButtonClass} onClick={openAddForm}>
          <Plus className="h-4 w-4" aria-hidden />
          {copy.add}
        </button>
      </div>

      {orderedCertificates.length > 6 ? (
        <div className="px-5 pb-4">
          <div className="relative max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={copy.searchPlaceholder}
              aria-label={copy.searchPlaceholder}
              className={`${inputClass} h-9 pl-9`}
            />
          </div>
        </div>
      ) : null}

      <div className="border-t border-slate-100">
        {isLoading ? (
          <div className="space-y-4 px-5 py-4" aria-hidden>
            {[0, 1, 2].map((row) => (
              <div key={row} className="flex items-center gap-3">
                <div className="h-10 w-10 animate-pulse rounded-lg bg-slate-100" />
                <div className="flex-1 space-y-2">
                  <div className="h-3.5 w-1/3 animate-pulse rounded bg-slate-100" />
                  <div className="h-3 w-1/4 animate-pulse rounded bg-slate-100" />
                </div>
              </div>
            ))}
          </div>
        ) : loadError ? (
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
            <p className="text-sm text-slate-600">{loadError} Check your connection and try again.</p>
            <button
              type="button"
              onClick={() => void fetchCertificates()}
              className="rounded-lg text-sm font-semibold text-slate-900 underline-offset-2 transition hover:underline"
            >
              Retry
            </button>
          </div>
        ) : orderedCertificates.length === 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-6">
            <p className="text-sm text-slate-500">No certificates yet. Add your first credential to get started.</p>
            <button
              type="button"
              onClick={openAddForm}
              className="rounded-lg text-sm font-semibold text-slate-900 underline-offset-2 transition hover:underline"
            >
              {copy.add}
            </button>
          </div>
        ) : visibleCertificates.length === 0 ? (
          <p className="px-5 py-4 text-sm text-slate-500">No certificates match &ldquo;{query.trim()}&rdquo;.</p>
        ) : (
          <ul className="divide-y divide-slate-100">{visibleCertificates.map(renderRow)}</ul>
        )}
      </div>

      {isModalOpen ? (
        <CertificateForm
          certificate={selected}
          onSave={handleSave}
          onCancel={() => {
            setIsModalOpen(false);
            setSelected(null);
          }}
        />
      ) : null}
    </section>
  );
};

export default CertificatesManagement;
