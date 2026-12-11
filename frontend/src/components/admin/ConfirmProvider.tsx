"use client";

import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useRef,
  useState,
} from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";

interface ConfirmOptions {
  title: string;
  description: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
}

type Confirm = (options: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = createContext<Confirm | null>(null);

/** Wording for the usual "remove this row for good" question. */
export const deleteConfirmation = (noun: string, description?: string): ConfirmOptions => ({
  title: `Delete this ${noun}?`,
  description: description ?? `This permanently removes the ${noun} from your site. There is no undo.`,
  confirmLabel: "Delete",
});

/**
 * Replaces the browser's confirm() box. `await` the answer and carry on as
 * before; the page and whatever is open on it stay exactly as they were.
 * The cancel button takes focus, so Enter or Escape always means "keep it".
 */
export const useConfirm = (): Confirm => {
  const confirm = useContext(ConfirmContext);
  if (!confirm) throw new Error("useConfirm must be used inside <ConfirmProvider>");
  return confirm;
};

const ConfirmProvider = ({ children }: { children: ReactNode }) => {
  const [request, setRequest] = useState<(ConfirmOptions & { key: number }) | null>(null);
  const pending = useRef<((confirmed: boolean) => void) | null>(null);
  // Opened from state, without a Dialog.Trigger, so Radix would drop focus on
  // <body> when it closes. Remember who had focus instead.
  const returnFocusTo = useRef<HTMLElement | null>(null);

  const close = (confirmed: boolean) => {
    pending.current?.(confirmed);
    pending.current = null;
    setRequest(null);
  };

  const confirm = useCallback<Confirm>(
    (options) =>
      new Promise<boolean>((resolve) => {
        pending.current?.(false);
        pending.current = resolve;
        setRequest({ ...options, key: Date.now() });
      }),
    []
  );

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <DialogPrimitive.Root
        open={request !== null}
        onOpenChange={(next) => {
          if (!next) close(false);
        }}
      >
        {request ? (
          <DialogPrimitive.Portal>
            {/* Above the z-50 form modals, below the expired-session dialog. */}
            <DialogPrimitive.Overlay className="fixed inset-0 z-[65] bg-slate-900/50 backdrop-blur-[2px]" />
            <DialogPrimitive.Content
              key={request.key}
              onOpenAutoFocus={(event) => {
                returnFocusTo.current = document.activeElement as HTMLElement | null;
                event.preventDefault();
                document.getElementById("confirm-cancel")?.focus();
              }}
              onCloseAutoFocus={(event) => {
                const target = returnFocusTo.current;
                if (!target?.isConnected) return;
                event.preventDefault();
                target.focus({ preventScroll: true });
              }}
              // Form modals close on any Escape they hear. Keep this one to
              // itself so cancelling here does not also throw the form away.
              onKeyDownCapture={(event) => {
                if (event.key !== "Escape") return;
                event.stopPropagation();
                close(false);
              }}
              className={cn(
                "fixed left-1/2 top-1/2 z-[65] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2",
                "rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl outline-none"
              )}
            >
              <div className="flex items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-rose-100 text-rose-700">
                  <AlertTriangle className="h-4 w-4" aria-hidden />
                </span>
                <div className="min-w-0">
                  <DialogPrimitive.Title className="text-base font-semibold text-slate-900">
                    {request.title}
                  </DialogPrimitive.Title>
                  <DialogPrimitive.Description className="mt-1 text-sm leading-relaxed text-slate-600">
                    {request.description}
                  </DialogPrimitive.Description>
                </div>
              </div>
              <div className="mt-6 flex justify-end gap-2">
                <button
                  type="button"
                  id="confirm-cancel"
                  onClick={() => close(false)}
                  className="h-9 rounded-md border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                >
                  {request.cancelLabel ?? "Cancel"}
                </button>
                <button
                  type="button"
                  onClick={() => close(true)}
                  className="h-9 rounded-md bg-rose-600 px-4 text-sm font-semibold text-white transition hover:bg-rose-700"
                >
                  {request.confirmLabel ?? "Confirm"}
                </button>
              </div>
            </DialogPrimitive.Content>
          </DialogPrimitive.Portal>
        ) : null}
      </DialogPrimitive.Root>
    </ConfirmContext.Provider>
  );
};

export default ConfirmProvider;
