"use client";

import { useFormContext, useWatch } from "react-hook-form";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { BlogPostFormValues, BlogPostStatus } from "./formValues";
import { saveLabelFor } from "./EditorHeader";
import { useEditorStore, type EditorFieldId } from "./editorStore";

const issueTargets: Record<string, { label: string; field: EditorFieldId }> = {
  title: { label: "Title", field: "title" },
  slug: { label: "Slug", field: "slug" },
  excerpt: { label: "Excerpt", field: "excerpt" },
  content: { label: "Body", field: "content" },
  category: { label: "Category", field: "category" },
  tags: { label: "Tags", field: "tags" },
  cover_image_url: { label: "Cover image", field: "cover_image_url" },
  og_image_url: { label: "Open Graph image", field: "og_image_url" },
  seo_title: { label: "SEO title", field: "seo_title" },
  seo_description: { label: "SEO description", field: "seo_description" },
  seo_keywords: { label: "SEO keywords", field: "seo_keywords" },
  external_url: { label: "Original URL", field: "external_url" },
  external_source: { label: "Source", field: "external_source" },
  status: { label: "Status", field: "status" },
  is_external: { label: "External article", field: "is_external" },
  is_featured: { label: "Feature this post", field: "is_featured" },
};

interface EditorFooterProps {
  saving: boolean;
  dirty: boolean;
  /** Status of the saved record, which tells a first publish from an update. */
  serverStatus: BlogPostStatus | null;
  onSave: () => void;
  onRequestClose: () => void;
  /** Metrics in collapsed form, for screens without the side panel. */
  metricsSlot?: React.ReactNode;
}

/** Always visible. Lists what blocks a save and holds the way out. */
const EditorFooter = ({
  saving,
  dirty,
  serverStatus,
  onSave,
  onRequestClose,
  metricsSlot,
}: EditorFooterProps) => {
  const { control, formState } = useFormContext<BlogPostFormValues>();
  const jumpToField = useEditorStore((state) => state.jumpToField);
  const status = (useWatch({ control, name: "status" }) ?? "draft") as BlogPostStatus;
  const saveLabel = saveLabelFor(status, serverStatus);

  const issues = Object.keys(formState.errors)
    .map((name) => ({ name, ...issueTargets[name] }))
    .filter((issue) => Boolean(issue.label));

  return (
    <footer className="relative z-20 flex min-h-16 items-center justify-between gap-4 border-t border-slate-200 bg-white px-4 py-2.5">
      <div aria-live="polite" className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
        {metricsSlot}
        {issues.length > 0 ? (
          <div className="min-w-0">
            <p className="text-xs font-medium text-rose-700">
              {issues.length === 1 ? "1 thing to fix" : `${issues.length} things to fix`}:
            </p>
            <ul className="flex flex-wrap gap-x-2.5">
              {issues.map((issue) => (
                <li key={issue.name}>
                  <button
                    type="button"
                    onClick={() => jumpToField(issue.field)}
                    className="text-xs text-rose-600 underline underline-offset-2 hover:text-rose-800"
                  >
                    {issue.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <Button type="button" variant="outline" size="sm" onClick={onRequestClose} disabled={saving}>
          {dirty ? "Discard" : "Close"}
        </Button>
        <Button type="button" size="sm" onClick={onSave} disabled={saving} className="min-w-[130px]">
          {saving ? <Loader2 className="animate-spin" /> : null}
          {saving ? "Saving..." : saveLabel}
        </Button>
      </div>
    </footer>
  );
};

export default EditorFooter;
