"use client";

import { deleteConfirmation, useConfirm } from "@/components/admin/ConfirmProvider";
import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import ExperienceForm from "./ExperienceForm";
import { useAdminStore } from "@/store/adminStore";
import { GripVertical, Plus, Search } from "lucide-react";
import Tooltip from "@/components/ui/tooltip";
import { useToast } from "@/components/ui/toast";
import { inputClass } from "@/components/admin/form/styles";
import { ExperienceBase, ExperienceResponse } from "@/services/api";
import { saveErrorDescription } from "@/lib/saveError";

const copy = {
  title: "Experience",
  subtitle: "Your roles in the order they appear on the experience timeline.",
  add: "Add experience",
  searchPlaceholder: "Search roles and companies",
};

const primaryButtonClass =
  "inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white transition hover:bg-slate-800";

const editTextButtonClass =
  "rounded-lg px-2 py-1 text-sm font-medium text-slate-600 transition hover:text-slate-900";

const deleteTextButtonClass =
  "rounded-lg px-2 py-1 text-sm font-medium text-slate-500 transition hover:text-rose-600";

const ExperienceManagement = () => {
  const { experience, fetchExperience, createExperience, updateExperience, deleteExperience } =
    useAdminStore();
  const { toast } = useToast();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedExperience, setSelectedExperience] = useState<ExperienceResponse | null>(null);
  const [orderedExperience, setOrderedExperience] = useState<ExperienceResponse[]>([]);
  const [draggedId, setDraggedId] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  const loadEntries = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    await fetchExperience();
    const storeError = useAdminStore.getState().error;
    setLoadError(storeError === "Failed to fetch experience" ? "Couldn't load experience entries." : null);
    setIsLoading(false);
  }, [fetchExperience]);

  useEffect(() => {
    void loadEntries();
  }, [loadEntries]);

  useEffect(() => {
    setOrderedExperience(experience);
  }, [experience]);

  const openAddForm = () => {
    setSelectedExperience(null);
    setIsModalOpen(true);
  };

  const handleSaveExperience = async (experienceData: ExperienceBase) => {
    try {
      if (selectedExperience) {
        await updateExperience(selectedExperience.id, experienceData);
        toast({
          title: "Experience updated",
          description: "Experience entry saved successfully.",
          variant: "success",
        });
      } else {
        await createExperience({
          ...experienceData,
          display_order: orderedExperience.length,
        });
        toast({
          title: "Experience added",
          description: "New experience entry created.",
          variant: "success",
        });
      }
      setIsModalOpen(false);
      setSelectedExperience(null);
    } catch (error) {
      console.error("Failed to save experience:", error);
      toast({
        title: "Unable to save experience",
        description: saveErrorDescription(error),
        variant: "error",
      });
    }
  };

  const confirmDialog = useConfirm();

  const handleDeleteExperience = async (id: number) => {
    if (await confirmDialog(deleteConfirmation("experience entry"))) {
      try {
        await deleteExperience(id);
        toast({
          title: "Experience deleted",
          description: "The entry has been removed.",
          variant: "success",
        });
      } catch (error) {
        console.error("Failed to delete experience:", error);
        toast({
          title: "Unable to delete experience",
          description: "Please try again in a moment.",
          variant: "error",
        });
      }
    }
  };

  const persistOrder = async (nextItems: ExperienceResponse[]) => {
    setOrderedExperience(nextItems);
    try {
      await Promise.all(
        nextItems.map((item, index) => updateExperience(item.id, { display_order: index }))
      );
      toast({
        title: "Experience order updated",
        description: "Display order has been saved.",
        variant: "success",
      });
    } catch (error) {
      console.error("Failed to reorder experience", error);
      toast({
        title: "Unable to reorder experience",
        description: "Please try again.",
        variant: "error",
      });
    }
  };

  const handleDrop = (targetId: number) => {
    if (draggedId === null || draggedId === targetId) return;
    const currentIndex = orderedExperience.findIndex((item) => item.id === draggedId);
    const targetIndex = orderedExperience.findIndex((item) => item.id === targetId);
    if (currentIndex === -1 || targetIndex === -1) return;
    const next = [...orderedExperience];
    const [moved] = next.splice(currentIndex, 1);
    next.splice(targetIndex, 0, moved);
    persistOrder(next).catch(() => null);
    setDraggedId(null);
  };

  const normalizedQuery = query.trim().toLowerCase();
  const visibleEntries = normalizedQuery
    ? orderedExperience.filter((exp) =>
        `${exp.title} ${exp.company}`.toLowerCase().includes(normalizedQuery)
      )
    : orderedExperience;

  const renderRow = (exp: ExperienceResponse) => (
    <li
      key={exp.id}
      className="flex items-center gap-3 px-5 py-3"
      draggable={!normalizedQuery}
      onDragStart={() => setDraggedId(exp.id)}
      onDragOver={(event) => event.preventDefault()}
      onDrop={() => handleDrop(exp.id)}
    >
      {!normalizedQuery ? (
        <Tooltip content="Drag to reorder">
          <span className="cursor-grab text-slate-300">
            <GripVertical className="h-4 w-4" aria-hidden />
          </span>
        </Tooltip>
      ) : null}
      {exp.company_logo_url ? (
        <Image
          src={exp.company_logo_url}
          alt={exp.company}
          width={40}
          height={40}
          unoptimized
          className="h-10 w-10 rounded-lg object-contain bg-white"
        />
      ) : (
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-sm font-semibold text-slate-500">
          {(exp.company || "?").slice(0, 1).toUpperCase()}
        </span>
      )}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="truncate text-sm font-medium text-slate-900">
            {exp.title} at {exp.company}
          </p>
          {exp.is_current ? (
            <span className="inline-flex items-center rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
              Current
            </span>
          ) : null}
        </div>
        <p className="mt-0.5 truncate text-xs text-slate-500">
          {[exp.period, exp.location].filter(Boolean).join(" · ")}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <button
          type="button"
          className={editTextButtonClass}
          onClick={() => {
            setSelectedExperience(exp);
            setIsModalOpen(true);
          }}
        >
          Edit
        </button>
        <button type="button" className={deleteTextButtonClass} onClick={() => handleDeleteExperience(exp.id)}>
          Delete
        </button>
      </div>
    </li>
  );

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

      {orderedExperience.length > 6 ? (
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
              onClick={() => void loadEntries()}
              className="rounded-lg text-sm font-semibold text-slate-900 underline-offset-2 transition hover:underline"
            >
              Retry
            </button>
          </div>
        ) : orderedExperience.length === 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-6">
            <p className="text-sm text-slate-500">No experience entries yet. Add your first role to get started.</p>
            <button
              type="button"
              onClick={openAddForm}
              className="rounded-lg text-sm font-semibold text-slate-900 underline-offset-2 transition hover:underline"
            >
              {copy.add}
            </button>
          </div>
        ) : visibleEntries.length === 0 ? (
          <p className="px-5 py-4 text-sm text-slate-500">No entries match &ldquo;{query.trim()}&rdquo;.</p>
        ) : (
          <ul className="divide-y divide-slate-100">{visibleEntries.map(renderRow)}</ul>
        )}
      </div>

      {isModalOpen && (
        <ExperienceForm
          experience={selectedExperience}
          onSave={handleSaveExperience}
          onCancel={() => {
            setIsModalOpen(false);
            setSelectedExperience(null);
          }}
        />
      )}
    </section>
  );
};

export default ExperienceManagement;
