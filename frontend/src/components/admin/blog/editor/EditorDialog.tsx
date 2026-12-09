"use client";

import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

interface EditorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: React.ReactNode;
  /** Narrowest dialog; anything wider passes a class. */
  widthClass?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  /** Selector of the control to focus on open. Without it, the first control takes focus. */
  initialFocus?: string;
}

/**
 * Small modal used for everything that opens from inside the editor
 * (confirmations, link and embed forms, import). Built on Radix so focus is
 * trapped and Escape closes only the top layer.
 */
const EditorDialog = ({
  open,
  onOpenChange,
  title,
  description,
  widthClass = "max-w-md",
  children,
  footer,
  initialFocus,
}: EditorDialogProps) => {
  // These dialogs are opened from state, without a Dialog.Trigger, so Radix
  // would drop focus on <body> when they close. Remember who had focus instead.
  const returnFocusTo = React.useRef<HTMLElement | null>(null);

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[60] bg-slate-900/40 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <DialogPrimitive.Content
          // Without a description there is nothing to point at, and repeating
          // the title would only make screen readers hear it twice.
          {...(description ? {} : { "aria-describedby": undefined })}
          onOpenAutoFocus={(event) => {
            // Runs before focus moves into the dialog.
            returnFocusTo.current = document.activeElement as HTMLElement | null;
            // The editor around this dialog still holds focus at this point, so
            // an input's own autoFocus is pulled straight back out. Focus the
            // intended control now instead, while the editor's trap is paused.
            const preferred = initialFocus
              ? (event.currentTarget as HTMLElement | null)?.querySelector<HTMLElement>(initialFocus)
              : null;
            if (!preferred) return;
            event.preventDefault();
            preferred.focus({ preventScroll: true });
            // An existing value is replaced by typing, as in a browser's address bar.
            if (preferred instanceof HTMLInputElement && /^(text|url|search|tel)$/.test(preferred.type)) {
              preferred.select();
            }
          }}
          onCloseAutoFocus={(event) => {
            const target = returnFocusTo.current;
            if (!target?.isConnected) return;
            event.preventDefault();
            target.focus({ preventScroll: true });
          }}
          className={cn(
            "fixed left-1/2 top-1/2 z-[60] w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-white p-6 shadow-2xl outline-none data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95",
            widthClass
          )}
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <DialogPrimitive.Title className="text-base font-semibold text-slate-900">
                {title}
              </DialogPrimitive.Title>
              {description ? (
                <DialogPrimitive.Description className="mt-1 text-sm leading-relaxed text-slate-500">
                  {description}
                </DialogPrimitive.Description>
              ) : null}
            </div>
            <DialogPrimitive.Close
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-slate-200 text-slate-500 transition hover:text-slate-900 focus-visible:ring-2 focus-visible:ring-slate-900/20"
              aria-label="Close dialog"
            >
              <X className="h-4 w-4" />
            </DialogPrimitive.Close>
          </div>
          <div className="mt-4">{children}</div>
          {footer ? <div className="mt-5 flex justify-end gap-2">{footer}</div> : null}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
};

export default EditorDialog;

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: React.ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: "default" | "danger";
  onConfirm: () => void;
  onCancel: () => void;
  /** An extra, less prominent way out, offered between cancel and confirm. */
  secondary?: { label: string; onSelect: () => void };
}

export const ConfirmDialog = ({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = "Cancel",
  tone = "default",
  onConfirm,
  onCancel,
  secondary,
}: ConfirmDialogProps) => (
  <EditorDialog
    open={open}
    onOpenChange={(next) => {
      if (!next) onCancel();
    }}
    title={title}
    // The reason for asking doubles as the dialog's accessible description,
    // instead of a screen reader hearing the question twice.
    description={description}
    initialFocus="[data-dialog-cancel]"
  >
    <div className="mt-1 flex flex-wrap justify-end gap-2">
      <button
        type="button"
        data-dialog-cancel
        onClick={onCancel}
        className="h-9 rounded-md border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
      >
        {cancelLabel}
      </button>
      {secondary ? (
        <button
          type="button"
          onClick={secondary.onSelect}
          className="h-9 rounded-md border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
        >
          {secondary.label}
        </button>
      ) : null}
      <button
        type="button"
        onClick={onConfirm}
        className={cn(
          "h-9 rounded-md px-4 text-sm font-semibold text-white transition",
          tone === "danger" ? "bg-rose-600 hover:bg-rose-700" : "bg-slate-900 hover:bg-slate-700"
        )}
      >
        {confirmLabel}
      </button>
    </div>
  </EditorDialog>
);
