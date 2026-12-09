"use client";

import { ReactNode, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export type DropdownItem = {
  label: string;
  icon?: ReactNode;
  onSelect: () => void;
  disabled?: boolean;
  /** Shown as a tooltip, usually to explain why the item is disabled. */
  hint?: string;
};

interface DropdownMenuProps {
  label: string;
  items: DropdownItem[];
  trigger?: ReactNode;
  variant?: "outline" | "ghost";
  size?: "sm" | "default";
  align?: "start" | "end";
  className?: string;
}

/**
 * Minimal menu button. The list is portalled and fixed-positioned so it is
 * never clipped by the editor's scrolling panes or sticky header.
 */
const DropdownMenu = ({
  label,
  items,
  trigger,
  variant = "outline",
  size = "sm",
  align = "start",
  className,
}: DropdownMenuProps) => {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<{ top: number; left?: number; right?: number } | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const menuId = useId();

  const close = (restoreFocus = true) => {
    setOpen(false);
    if (restoreFocus) triggerRef.current?.focus();
  };

  useEffect(() => {
    if (!open) return;

    const place = () => {
      const rect = triggerRef.current?.getBoundingClientRect();
      if (!rect) return;
      setPosition(
        align === "end"
          ? { top: rect.bottom + 4, right: window.innerWidth - rect.right }
          : { top: rect.bottom + 4, left: rect.left }
      );
    };
    place();

    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (triggerRef.current?.contains(target) || listRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        close();
        return;
      }
      if (event.key === "Tab") {
        setOpen(false);
        return;
      }
      if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;

      const enabled = Array.from(
        listRef.current?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)") ?? []
      );
      if (enabled.length === 0) return;
      event.preventDefault();
      const currentIndex = enabled.indexOf(document.activeElement as HTMLButtonElement);
      const step = event.key === "ArrowDown" ? 1 : -1;
      const nextIndex = currentIndex === -1 ? (step === 1 ? 0 : enabled.length - 1) : (currentIndex + step + enabled.length) % enabled.length;
      enabled[nextIndex]?.focus();
    };

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open, align]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((value) => !value)}
        className={cn(
          "inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md text-sm font-medium transition disabled:pointer-events-none disabled:opacity-50",
          size === "sm" ? "h-8 px-2.5" : "h-9 px-3",
          variant === "outline"
            ? "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
          className
        )}
      >
        {trigger ?? label}
        <ChevronDown className="h-3.5 w-3.5 text-slate-400" aria-hidden />
      </button>
      {open && position
        ? createPortal(
            <div
              ref={listRef}
              id={menuId}
              role="menu"
              aria-label={label}
              style={{ top: position.top, left: position.left, right: position.right }}
              className="fixed z-[70] min-w-[13rem] rounded-lg border border-slate-200 bg-white p-1 shadow-xl"
            >
              {items.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  role="menuitem"
                  disabled={item.disabled}
                  title={item.disabled ? item.hint : undefined}
                  onClick={() => {
                    setOpen(false);
                    item.onSelect();
                  }}
                  className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-sm text-slate-700 transition hover:bg-slate-100 hover:text-slate-900 disabled:cursor-not-allowed disabled:text-slate-400 disabled:hover:bg-transparent [&_svg]:h-4 [&_svg]:w-4 [&_svg]:shrink-0"
                >
                  {item.icon}
                  <span className="min-w-0 flex-1">{item.label}</span>
                </button>
              ))}
            </div>,
            document.body
          )
        : null}
    </>
  );
};

export default DropdownMenu;
