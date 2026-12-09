"use client";

import { useRef } from "react";
import { useFormContext, useWatch } from "react-hook-form";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Eye, EyeOff, Link2, Loader2, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { AutosaveSnapshot } from "./AutosaveControllerBridge";
import DropdownMenu from "./DropdownMenu";
import { statusOptions, type BlogPostFormValues, type BlogPostStatus } from "./formValues";

const statusBadgeClass: Record<BlogPostStatus, string> = {
  published: "bg-emerald-100 text-emerald-700",
  coming_soon: "bg-amber-100 text-amber-700",
  draft: "bg-slate-100 text-slate-600",
};

export const statusLabel = (status: BlogPostStatus) =>
  statusOptions.find((option) => option.value === status)?.label ?? status;

/** The primary button says what pressing it will do. */
export const saveLabelFor = (status: BlogPostStatus, serverStatus: BlogPostStatus | null) =>
  status === "draft"
    ? "Save draft"
    : status === "coming_soon"
      ? "Save coming soon"
      : serverStatus === "published"
        ? "Save changes"
        : "Publish";

interface EditorHeaderProps {
  mode: "new" | "edit";
  /** Status of the saved record. Null while the post has never been saved. */
  serverStatus: BlogPostStatus | null;
  autosave: AutosaveSnapshot;
  saving: boolean;
  previewOpen: boolean;
  onTogglePreview: () => void;
  onImportFromUrl: () => void;
  onImportFromPlatform: () => void;
  onSave: () => void;
  onRequestClose: () => void;
  onRetryAutosave: () => void;
}

const formatTime = (value: Date) =>
  value.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

/** Top bar: what is being edited, whether it is saved, and the way out. */
const EditorHeader = ({
  mode,
  serverStatus,
  autosave,
  saving,
  previewOpen,
  onTogglePreview,
  onImportFromUrl,
  onImportFromPlatform,
  onSave,
  onRequestClose,
  onRetryAutosave,
}: EditorHeaderProps) => {
  const { control, trigger } = useFormContext<BlogPostFormValues>();
  const title = useWatch({ control, name: "title" }) ?? "";
  const status = (useWatch({ control, name: "status" }) ?? "draft") as BlogPostStatus;
  const saveLabel = saveLabelFor(status, serverStatus);

  // `trigger` validates everything and focuses the first invalid field,
  // which is where "fix errors" should lead.
  const triggerRef = useRef(trigger);
  triggerRef.current = trigger;

  return (
    <header className="relative z-20 flex min-h-16 items-center gap-3 border-b border-slate-200 bg-white px-4 py-2.5">
      <DialogPrimitive.Description className="sr-only">
        Blog post editor. Escape closes it; unsaved changes are confirmed first.
      </DialogPrimitive.Description>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-400">
            {mode === "edit" ? "Edit post" : "New post"}
          </p>
          <span
            className={cn("rounded-full px-2 py-0.5 text-[10px] font-semibold", statusBadgeClass[status])}
          >
            {statusLabel(status)}
          </span>
        </div>
        <DialogPrimitive.Title className="truncate text-sm font-semibold text-slate-900">
          {title?.trim() || "Untitled post"}
        </DialogPrimitive.Title>
      </div>

      <div className="hidden items-center gap-1 text-xs text-slate-500 md:flex" aria-live="polite">
        {autosave.state === "saving" ? (
          <span className="inline-flex items-center gap-1.5">
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> Saving...
          </span>
        ) : autosave.state === "saved" ? (
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            Saved {autosave.savedAt ? formatTime(autosave.savedAt) : ""}
          </span>
        ) : autosave.state === "local" ? (
          <span
            className="inline-flex items-center gap-1.5"
            title="This post only reaches the site when you press Save."
          >
            <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-slate-400" />
            Saved in this browser, not live
          </span>
        ) : autosave.state === "invalid" ? (
          <button
            type="button"
            onClick={() => void triggerRef.current()}
            title={autosave.message ?? "Fix the highlighted fields"}
            className="inline-flex items-center gap-1.5 rounded px-1.5 py-0.5 font-medium text-amber-700 hover:bg-amber-50"
          >
            <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-amber-500" />
            Fix errors to autosave
          </button>
        ) : autosave.state === "error" ? (
          <button
            type="button"
            onClick={onRetryAutosave}
            className="inline-flex items-center gap-1.5 rounded px-1.5 py-0.5 font-medium text-rose-700 hover:bg-rose-50"
          >
            <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-rose-500" />
            Couldn&apos;t autosave. Retry
          </button>
        ) : (
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-slate-300" />
            {mode === "new" ? "Not saved yet" : "Up to date"}
          </span>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <DropdownMenu
          label="Import"
          trigger={
            <>
              <Sparkles /> <span className="hidden sm:inline">Import</span>
            </>
          }
          items={[
            {
              label: "From a URL",
              icon: <Link2 />,
              hint: "Analyzes any article link and fills in the details.",
              onSelect: onImportFromUrl,
            },
            {
              label: "From X, LinkedIn or Medium",
              icon: <Sparkles />,
              onSelect: onImportFromPlatform,
            },
          ]}
        />

        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-pressed={previewOpen}
          onClick={onTogglePreview}
          title="Toggle the preview (Ctrl+Shift+P)"
        >
          {previewOpen ? <EyeOff /> : <Eye />}
          <span className="hidden sm:inline">Preview</span>
        </Button>

        <Button type="button" size="sm" onClick={onSave} disabled={saving} className="min-w-[110px]">
          {saving ? <Loader2 className="animate-spin" /> : null}
          {saving ? "Saving..." : saveLabel}
        </Button>

        <button
          type="button"
          onClick={onRequestClose}
          aria-label="Close editor"
          title="Close (Escape)"
          className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 text-slate-500 transition hover:text-slate-900 focus-visible:ring-2 focus-visible:ring-slate-900/20"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </header>
  );
};

export default EditorHeader;
