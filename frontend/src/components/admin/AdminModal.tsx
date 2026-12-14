"use client";

import { ReactNode } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useConfirm } from "./ConfirmProvider";

export interface ModalSection {
  id: string;
  label: string;
}

interface AdminModalProps {
  title: string;
  description?: string;
  children: ReactNode;
  onClose: () => void;
  /** Kept for older callers; `size` is the usual way to pick a width. */
  maxWidthClass?: string;
  size?: "md" | "lg" | "xl";
  /** Actions. Lives in a bar that stays put while the form scrolls. */
  footer?: ReactNode;
  /** Jump menu for long forms. Each id must match a FormSection. */
  sections?: ModalSection[];
  /** Asks before closing, so a half-filled form is never lost by accident. */
  dirty?: boolean;
}

const sizeClass = {
  md: "max-w-2xl",
  lg: "max-w-4xl",
  xl: "max-w-6xl",
};

/**
 * The one modal for admin forms. Built on Radix, so focus is trapped, Escape
 * and outside clicks close only this layer, and focus returns to the opener.
 */
const AdminModal = ({
  title,
  description,
  children,
  onClose,
  maxWidthClass,
  size = "lg",
  footer,
  sections,
  dirty = false,
}: AdminModalProps) => {
  const confirmDialog = useConfirm();

  const requestClose = async () => {
    if (dirty) {
      const discard = await confirmDialog({
        title: "Discard these changes?",
        description: "What you entered in this form has not been saved.",
        confirmLabel: "Discard",
      });
      if (!discard) return;
    }
    onClose();
  };

  const jumpTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <DialogPrimitive.Root open onOpenChange={(next) => !next && void requestClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[60] bg-slate-900/50 backdrop-blur-[2px]" />
        <DialogPrimitive.Content
          className={cn(
            "fixed left-1/2 top-1/2 z-[60] flex max-h-[92vh] w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl outline-none",
            maxWidthClass ?? sizeClass[size]
          )}
        >
          <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4">
            <div className="min-w-0">
              <DialogPrimitive.Title className="text-lg font-semibold text-slate-900">{title}</DialogPrimitive.Title>
              {description ? (
                <DialogPrimitive.Description className="mt-0.5 text-sm text-slate-500">{description}</DialogPrimitive.Description>
              ) : null}
            </div>
            <DialogPrimitive.Close
              aria-label="Close"
              onClick={(event) => {
                event.preventDefault();
                void requestClose();
              }}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 text-slate-500 transition hover:text-slate-900"
            >
              <X className="h-4 w-4" aria-hidden />
            </DialogPrimitive.Close>
          </div>

          <div className={cn("min-h-0 flex-1 overflow-y-auto", sections?.length ? "grid grid-cols-1 lg:grid-cols-[180px_1fr]" : "")}>
            {sections?.length ? (
              <nav
                aria-label="Form sections"
                className="hidden border-r border-slate-200 px-3 py-4 lg:block lg:sticky lg:top-0 lg:self-start"
              >
                {sections.map((section) => (
                  <button
                    key={section.id}
                    type="button"
                    onClick={() => jumpTo(section.id)}
                    className="block w-full rounded-lg px-3 py-2 text-left text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
                  >
                    {section.label}
                  </button>
                ))}
              </nav>
            ) : null}
            <div className={cn("px-6 py-5", sections?.length && "col-start-1 lg:col-start-2")}>{children}</div>
          </div>

          {footer ? <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-white px-6 py-3">{footer}</div> : null}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
};

export default AdminModal;
