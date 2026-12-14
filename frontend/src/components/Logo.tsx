import React from "react";

/**
 * Brand mark: a geometric G whose bar carries on as a lit underscore.
 * It reads as a prompt waiting for input. One shape, one accent, nothing else.
 * The underscore blinks like a cursor while the link around it is hovered.
 */
export default function Logo({
  className = "h-8 w-8 text-zinc-900",
  title = "Giga Hidjrika",
}: {
  className?: string;
  title?: string;
}) {
  return (
    <svg className={className} viewBox="0 0 104 96" fill="none" role="img" aria-label={title}>
      <path
        d="M67.5 24.5 A31.5 31.5 0 1 0 76 61"
        stroke="currentColor"
        strokeWidth="14"
      />
      <path d="M76 61 H48" stroke="currentColor" strokeWidth="14" />
      <path
        className="logo-cursor"
        d="M80 61 H97"
        stroke="var(--accent-color, #10b981)"
        strokeWidth="14"
      />
    </svg>
  );
}
