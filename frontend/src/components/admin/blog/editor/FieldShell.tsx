"use client";

import { ReactNode } from "react";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import type { EditorFieldId } from "./editorStore";

interface FieldShellProps {
  fieldId: EditorFieldId;
  /** Omit for controls that carry their own label, such as switch rows. */
  label?: string;
  required?: boolean;
  /** When there is no label, the accessible name of the control. */
  unlabelled?: string;
  /** The one helper line for this field. Not repeated as a tooltip. */
  hint?: ReactNode;
  error?: string;
  /** Right-aligned beside the label, typically a character counter. */
  trailing?: ReactNode;
  /** Marks fields that still block a publish. */
  publishing?: boolean;
  children: (args: { describedBy?: string; invalid: boolean }) => ReactNode;
}

/** Label + control + hint/error. `data-field-id` is the target of click-to-edit. */
const FieldShell = ({
  fieldId,
  label,
  unlabelled,
  required = false,
  hint,
  error,
  trailing,
  publishing = false,
  children,
}: FieldShellProps) => {
  const invalid = Boolean(error);
  const describedBy = error ? `${fieldId}-error` : hint ? `${fieldId}-hint` : undefined;

  return (
    <div data-field-id={fieldId} className="editor-field space-y-1.5">
      {label || trailing ? (
        <div className="flex items-baseline justify-between gap-3">
          {label ? (
            <Label htmlFor={fieldId} className="text-slate-700">
              {label}
              {required ? (
                <span aria-hidden className="ml-0.5 text-rose-600">
                  *
                </span>
              ) : null}
            </Label>
          ) : (
            <span className="sr-only">{unlabelled}</span>
          )}
          {publishing ? (
            <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-700">
              needed to publish
            </span>
          ) : null}
          {trailing}
        </div>
      ) : null}
      {children({ describedBy, invalid })}
      {error ? (
        <p id={`${fieldId}-error`} role="alert" className="text-xs font-medium text-rose-600">
          {error}
        </p>
      ) : hint ? (
        <p id={`${fieldId}-hint`} className={cn("text-xs text-slate-500", publishing && "text-amber-700")}>
          {hint}
        </p>
      ) : null}
    </div>
  );
};

export default FieldShell;
