"use client";

import { ReactNode, useId } from "react";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { fieldLabelClass } from "./styles";

interface AdminFieldProps {
  id?: string;
  label?: string;
  required?: boolean;
  /** One short helper line under the control. Say what to write, not what the field is. */
  hint?: ReactNode;
  error?: string;
  /** Right-aligned beside the label, typically a character counter. */
  trailing?: ReactNode;
  className?: string;
  /** Marks optional fields so the required ones stand out by contrast. */
  optional?: boolean;
  /** Stretches the control over the full row instead of sharing it. */
  full?: boolean;
  children: (args: { id: string; describedBy?: string; invalid: boolean }) => ReactNode;
}

/**
 * Label + control + hint or error, wired for screen readers. Every admin form
 * control sits in one of these so all sections look and behave the same.
 */
const AdminField = ({
  id: idProp,
  label,
  required = false,
  hint,
  error,
  trailing,
  className,
  optional = false,
  full = false,
  children,
}: AdminFieldProps) => {
  const generated = useId();
  const id = idProp ?? generated;
  const invalid = Boolean(error);
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;

  return (
    <div data-field-id={id} className={cn("scroll-mt-28 space-y-1.5", full ? "col-span-full" : "", className)}>
      {label || trailing ? (
        <div className="flex items-baseline justify-between gap-3">
          {label ? (
            <Label htmlFor={id} className={fieldLabelClass}>
              {label}
              {required ? (
                <span aria-hidden className="ml-0.5 text-rose-600">
                  *
                </span>
              ) : null}
              {optional ? <span className="ml-1.5 text-xs font-normal text-slate-400">optional</span> : null}
            </Label>
          ) : (
            <span className="sr-only">Field</span>
          )}
          {trailing}
        </div>
      ) : null}
      {children({ id, describedBy, invalid })}
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-xs font-medium text-rose-600">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-xs leading-relaxed text-slate-500">
          {hint}
        </p>
      ) : null}
    </div>
  );
};

export default AdminField;
