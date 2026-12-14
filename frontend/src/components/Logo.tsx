import React from "react";

/**
 * Brand mark: a ball, drawn like the others with a ring and curved seams.
 * The ring is open on the right (G). A peak and its two legs stand inside it
 * (A), and those legs are the uprights of an H whose bar, in emerald, is also
 * the G's bar. One shape, one accent.
 */
export default function Logo({
  className = "h-8 w-8 text-zinc-900",
  title = "Giga Hidjrika",
}: {
  className?: string;
  title?: string;
}) {
  return (
    <svg className={className} viewBox="0 0 100 100" fill="none" role="img" aria-label={title}>
      <path
        d="M86.3 33.1 A40 40 0 1 0 87.6 63.7"
        stroke="currentColor"
        strokeWidth="8"
      />
      <path
        d="M18.9 75.1 Q30 36 50 26 Q70 36 81.1 75.1"
        stroke="currentColor"
        strokeWidth="8"
        strokeLinejoin="round"
      />
      <path d="M11.5 61 Q50 73 87.6 63.7" stroke="var(--accent-color, #10b981)" strokeWidth="8" />
    </svg>
  );
}
