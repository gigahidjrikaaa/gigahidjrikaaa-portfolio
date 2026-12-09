import { z } from "zod";
import type { BlogPostWritePayload } from "@/services/api";
import { slugRegex } from "@/lib/blogContent";

export type BlogPostStatus = "draft" | "coming_soon" | "published";

export const statusOptions: { value: BlogPostStatus; label: string; hint: string }[] = [
  { value: "draft", label: "Draft", hint: "Private. Only you can see it." },
  { value: "coming_soon", label: "Coming soon", hint: "Listed and readable by visitors, but views and likes are not counted." },
  { value: "published", label: "Published", hint: "Live on the blog with view and like counting." },
];

/**
 * What the editor edits. Metrics are deliberately absent: view and like counts
 * and the reading time only ever change through their own explicit actions,
 * so a stale value can never be written back by a save.
 */
export type BlogPostFormValues = {
  title: string;
  slug: string;
  excerpt?: string;
  content?: string;
  category?: string;
  tags?: string;
  cover_image_url?: string;
  og_image_url?: string;
  seo_title?: string;
  seo_description?: string;
  seo_keywords?: string;
  is_featured?: boolean;
  status: BlogPostStatus;
  is_external?: boolean;
  external_url?: string;
  external_source?: string;
};

/** Every field, in a stable order, for snapshots and comparisons. */
export const formFieldNames: (keyof BlogPostFormValues)[] = [
  "title",
  "slug",
  "excerpt",
  "content",
  "category",
  "tags",
  "cover_image_url",
  "og_image_url",
  "seo_title",
  "seo_description",
  "seo_keywords",
  "is_featured",
  "status",
  "is_external",
  "external_url",
  "external_source",
];

const optionalUrl = z.string().url("Enter a full URL starting with http:// or https://").optional().or(z.literal(""));

const blogPostFields = z.object({
  title: z.string().trim().min(1, "Title is required."),
  slug: z
    .string()
    .trim()
    .min(1, "Slug is required.")
    .regex(slugRegex, "Use lowercase letters, numbers, and dashes only."),
  excerpt: z.string().optional(),
  content: z.string().optional(),
  category: z.string().optional(),
  tags: z.string().optional(),
  cover_image_url: optionalUrl,
  og_image_url: optionalUrl,
  seo_title: z.string().max(60, "SEO title should be 60 characters or fewer.").optional(),
  seo_description: z.string().max(160, "SEO description should be 160 characters or fewer.").optional(),
  seo_keywords: z.string().optional(),
  is_featured: z.boolean().optional(),
  status: z.enum(["draft", "coming_soon", "published"]),
  is_external: z.boolean().optional(),
  external_url: optionalUrl,
  external_source: z.string().optional(),
});

/** Full validation, including the rules that only apply when publishing. */
export const blogPostSchema = blogPostFields.superRefine((data, ctx) => {
  if (data.status !== "published") return;

  if (data.is_external) {
    if (!data.external_url) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["external_url"],
        message: "External URL is required to publish an external post.",
      });
    }
    return;
  }

  const text = (data.content || "").replace(/<[^>]*>/g, "").trim();
  if (text.length === 0) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["content"],
      message: "Write some content before publishing.",
    });
  }
});

/** The same field rules without the publish-only ones, used before an autosave. */
export const blogPostAutosaveSchema = blogPostFields;

export const emptyFormValues = (status: BlogPostStatus = "draft"): BlogPostFormValues => ({
  title: "",
  slug: "",
  excerpt: "",
  content: "",
  category: "",
  tags: "",
  cover_image_url: "",
  og_image_url: "",
  seo_title: "",
  seo_description: "",
  seo_keywords: "",
  is_featured: false,
  status,
  is_external: false,
  external_url: "",
  external_source: "",
});

export function formValuesFromPost(post: {
  title?: string;
  slug?: string;
  excerpt?: string | null;
  content?: string | null;
  category?: string | null;
  tags?: string | null;
  cover_image_url?: string | null;
  og_image_url?: string | null;
  seo_title?: string | null;
  seo_description?: string | null;
  seo_keywords?: string | null;
  is_featured?: boolean | null;
  status?: string | null;
  is_external?: boolean | null;
  external_url?: string | null;
  external_source?: string | null;
}): BlogPostFormValues {
  const status = statusOptions.some((option) => option.value === post.status)
    ? (post.status as BlogPostStatus)
    : "draft";

  return {
    title: post.title || "",
    slug: post.slug || "",
    excerpt: post.excerpt || "",
    content: post.content || "",
    category: post.category || "",
    tags: post.tags || "",
    cover_image_url: post.cover_image_url || "",
    og_image_url: post.og_image_url || "",
    seo_title: post.seo_title || "",
    seo_description: post.seo_description || "",
    seo_keywords: post.seo_keywords || "",
    is_featured: Boolean(post.is_featured),
    status,
    is_external: Boolean(post.is_external),
    external_url: post.external_url || "",
    external_source: post.external_source || "",
  };
}

/** Keep only the editable fields, whatever extra keys a stored draft may carry. */
export function pickFormValues(values: Record<string, unknown>): BlogPostFormValues {
  const picked = {} as Record<string, unknown>;
  for (const name of formFieldNames) {
    picked[name] = values[name];
  }
  return formValuesFromPost(picked);
}

const normalise = (value: unknown) => {
  if (value === undefined || value === null) return "";
  if (typeof value === "string") return value;
  return String(value);
};

/** Compares against what was loaded, not against react-hook-form's defaults. */
export function sameFormValues(a: BlogPostFormValues, b: BlogPostFormValues): boolean {
  return formFieldNames.every((name) => normalise(a[name]) === normalise(b[name]));
}

const text = (value?: string) => (value && value.trim() ? value : null);

/**
 * What a save sends. Empty strings become null: the server leaves omitted
 * fields alone, so a cleared field must be sent explicitly to be cleared.
 * Metrics are never included; they only change through their own actions.
 */
export function toPayload(values: BlogPostFormValues): BlogPostWritePayload {
  return {
    title: values.title?.trim() ?? "",
    slug: values.slug?.trim() ?? "",
    excerpt: text(values.excerpt),
    content: text(values.content),
    category: text(values.category),
    tags: text(values.tags),
    cover_image_url: text(values.cover_image_url),
    og_image_url: text(values.og_image_url),
    seo_title: text(values.seo_title),
    seo_description: text(values.seo_description),
    seo_keywords: text(values.seo_keywords),
    is_featured: Boolean(values.is_featured),
    status: values.status,
    is_external: Boolean(values.is_external),
    external_url: text(values.external_url),
    external_source: text(values.external_source),
  };
}

/** Autosave never changes the address or visibility of a post. */
export function toAutosavePayload(values: BlogPostFormValues): BlogPostWritePayload {
  const payload = toPayload(values);
  delete payload.slug;
  delete payload.status;
  return payload;
}
