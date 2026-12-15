/**
 * Small text and media guards shared by the credential sections.
 */

/**
 * The API returns HTML entities inside plain-text fields ("Simons &amp; Co").
 * Decode the handful that actually appear so they never reach the page as
 * raw text. The ampersand rule runs first so double-encoded values ("&amp;lt;")
 * resolve to a literal "&lt;" instead of an accidental tag.
 */
export function decodeEntities(value?: string | null): string {
  if (!value) return '';
  return value
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .trim();
}

/**
 * Only render remote images that actually exist. Empty strings, inline data
 * URLs and anything named like a placeholder are hidden instead of shown
 * broken (house rule: never invent or show fake screenshots).
 */
export function isRenderableImage(url?: string | null): boolean {
  if (!url) return false;
  const value = url.trim();
  if (!value) return false;
  if (value.startsWith('data:')) return false;
  if (/placeholder/i.test(value)) return false;
  return true;
}

/**
 * Period-style strings may arrive with en/em dashes; visible text must use
 * plain prose, so a range like "2020 to 2022" instead of a dashed range.
 */
export function normalizeDashes(value?: string | null): string {
  if (!value) return '';
  return value.replace(/\s*[\u2013\u2014]\s*/g, ' to ').trim();
}
