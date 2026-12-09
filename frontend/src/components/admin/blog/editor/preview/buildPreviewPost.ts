import type { BlogPostResponse } from "@/services/api";
import type { BlogPostFormValues } from "../formValues";
import { displayedReadingTime, type MetricsState } from "../metricsStore";

export interface PreviewPostOrigin {
  id: number | null;
  published_at?: string | null;
  created_at?: string;
  updated_at?: string;
}

const text = (value?: string | null) => (value && value.trim() ? value : undefined);

/**
 * Turns what is in the form into the same shape the public pages receive, so
 * the preview can render the real components with unsaved values.
 */
export function buildPreviewPost(
  values: BlogPostFormValues,
  metrics: MetricsState,
  origin: PreviewPostOrigin
): BlogPostResponse {
  const now = new Date().toISOString();
  const readingTime = displayedReadingTime(metrics);
  const status = values.status ?? "draft";
  // A post about to be published for the first time will carry the publish date.
  const publishedAt =
    status === "published" && !origin.published_at ? now : (origin.published_at ?? null);

  return {
    id: origin.id ?? 0,
    title: values.title?.trim() || "Untitled post",
    slug: values.slug?.trim() || "untitled-post",
    excerpt: text(values.excerpt),
    content: text(values.content),
    category: text(values.category),
    tags: text(values.tags),
    cover_image_url: text(values.cover_image_url),
    og_image_url: text(values.og_image_url),
    seo_title: text(values.seo_title),
    seo_description: text(values.seo_description),
    seo_keywords: text(values.seo_keywords),
    reading_time_minutes: readingTime.minutes ?? undefined,
    reading_time_overridden: readingTime.manual,
    view_count: metrics.viewCount,
    like_count: metrics.likeCount,
    is_featured: Boolean(values.is_featured),
    status,
    is_external: Boolean(values.is_external),
    external_url: text(values.external_url),
    external_source: text(values.external_source),
    published_at: publishedAt,
    created_at: origin.created_at ?? now,
    updated_at: origin.updated_at ?? now,
  };
}
