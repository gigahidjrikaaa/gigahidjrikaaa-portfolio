/**
 * Shared helpers for blog content. Everything here is isomorphic: the same
 * code runs in the public server components and in the admin editor preview,
 * which is what keeps the two in agreement.
 */

/**
 * Tags and keywords are stored as one string. The editor accepts `;` or `,`,
 * so every reader must too, or a tag entered as `ai; product` renders as one chip.
 */
export function parseList(value?: string | null): string[] {
  if (!value) return [];
  return value
    .split(/[;,]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

export function stripHtml(html?: string | null): string {
  return (html || "").replace(/<[^>]*>/g, " ");
}

/**
 * The excerpt to show under a title. A few posts were saved with the title
 * pasted into the excerpt, which reads as a repeated headline, so those get none.
 */
export function postExcerpt(post: { title?: string | null; excerpt?: string | null }): string {
  const excerpt = (post.excerpt || "").trim();
  if (!excerpt) return "";
  return excerpt.toLowerCase() === (post.title || "").trim().toLowerCase() ? "" : excerpt;
}

export function countWords(text: string): number {
  const words = text.split(/\s+/).filter(Boolean);
  return words.length;
}

/** Words per minute used by the backend's `_calculate_reading_time`; keep both in step. */
export const WORDS_PER_MINUTE = 200;

/** Mirrors the backend so the live estimate equals the value the server stores on save. */
export function estimateReadingTime(html?: string | null): number | null {
  const words = countWords(stripHtml(html));
  if (words === 0) return null;
  return Math.max(1, Math.ceil(words / WORDS_PER_MINUTE));
}

/**
 * Tags the backend sanitizer keeps. Mirrors `ALLOWED_TAGS` in
 * `backend/app/utils/sanitizer.py`, which has a test asserting the two match.
 */
export const EDITOR_ALLOWED_TAGS = [
  "a", "abbr", "acronym", "b", "blockquote", "br", "code", "em", "h1", "h2", "h3",
  "hr", "i", "iframe", "img", "li", "ol", "p", "pre", "s", "strong", "u", "ul",
];

/**
 * Tag names the server will strip from the body on save. Pasting from another
 * editor is the usual source; the preview shows a notice instead of silently
 * showing formatting that will not survive.
 */
export function findUnsupportedTags(html?: string | null): string[] {
  if (!html) return [];
  const allowed = new Set(EDITOR_ALLOWED_TAGS);
  const found = new Set<string>();
  for (const match of html.matchAll(/<\s*\/?\s*([a-zA-Z][a-zA-Z0-9-]*)/g)) {
    const tag = match[1].toLowerCase();
    if (!allowed.has(tag)) found.add(tag);
  }
  return Array.from(found);
}

export function formatPostDate(
  value?: string | null,
  options: { month?: "short" | "long" } = {}
): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("en-US", {
    month: options.month ?? "short",
    day: "2-digit",
    year: "numeric",
  }).format(date);
}

export const slugify = (value: string) =>
  value
    .toLowerCase()
    .trim()
    // normalise unicode dashes (em-dash, en-dash, etc.) to a regular hyphen
    .replace(/[\u2012-\u2015\u2212\u2E3A\u2E3B\uFE58\uFE63\uFF0D]/g, "-")
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, ""); // strip leading/trailing dashes

export const slugRegex = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function countCharacters(value?: string | null): number {
  return (value || "").length;
}
