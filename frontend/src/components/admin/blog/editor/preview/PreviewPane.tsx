"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useFormContext } from "react-hook-form";
import {
  Ban,
  CircleCheck,
  Monitor,
  MousePointerClick,
  Pencil,
  Smartphone,
  TriangleAlert,
  X,
} from "lucide-react";
import { apiService, type BlogPostResponse } from "@/services/api";
import BlogArticle from "@/components/blog/BlogArticle";
import BlogCard from "@/components/BlogCard";
import FeaturedCard from "@/components/blog/FeaturedCard";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { OG_FALLBACK_IMAGE } from "@/lib/site";
import { pickFormValues, type BlogPostFormValues, type BlogPostStatus } from "../formValues";
import { useEditorStore, type EditorFieldId, type PreviewTab } from "../editorStore";
import { useMetricsStore } from "../metricsStore";
import DropdownMenu from "../DropdownMenu";
import PreviewFrame, { type HoverTarget } from "./PreviewFrame";
import { buildPreviewPost } from "./buildPreviewPost";
import SocialCard, { platformNames } from "./SocialCard";
import {
  evaluateSharing,
  shareDescription,
  shareImageSource,
  shareTitle,
  type SharePlatform,
  type SocialCheck,
} from "./socialChecks";

/** Logical viewport widths of the fake page. */
const DESKTOP_WIDTH = 1280;
const MOBILE_WIDTH = 390;
const SOCIAL_WIDTH = 720;

const tabs: { value: PreviewTab; label: string }[] = [
  { value: "post", label: "Post page" },
  { value: "card", label: "Card" },
  { value: "featured", label: "Featured" },
  { value: "social", label: "Social" },
];

const sharePlatforms: { value: SharePlatform; label: string }[] = [
  { value: "x", label: "X" },
  { value: "linkedin", label: "LinkedIn" },
  { value: "whatsapp", label: "WhatsApp" },
  { value: "google", label: "Google" },
];

/** Keyboard equivalent of click-to-edit: every place the current surface can jump to. */
const editTargets: Record<PreviewTab, { label: string; field: EditorFieldId }[]> = {
  post: [
    { label: "Title", field: "title" },
    { label: "Excerpt", field: "excerpt" },
    { label: "Body", field: "content" },
    { label: "Cover image", field: "cover_image_url" },
    { label: "Category", field: "category" },
    { label: "Tags", field: "tags" },
    { label: "Featured badge", field: "is_featured" },
  ],
  card: [
    { label: "Title", field: "title" },
    { label: "Excerpt", field: "excerpt" },
    { label: "Cover image", field: "cover_image_url" },
    { label: "Category", field: "category" },
    { label: "Tags", field: "tags" },
    { label: "Featured badge", field: "is_featured" },
    { label: "External source", field: "external_source" },
  ],
  featured: [
    { label: "Title", field: "title" },
    { label: "Excerpt", field: "excerpt" },
    { label: "Image", field: "og_image_url" },
    { label: "Category", field: "category" },
    { label: "Featured badge", field: "is_featured" },
  ],
  social: [
    { label: "Title", field: "title" },
    { label: "SEO title", field: "seo_title" },
    { label: "Description", field: "seo_description" },
    { label: "Excerpt", field: "excerpt" },
    { label: "Share image", field: "og_image_url" },
    { label: "Cover image", field: "cover_image_url" },
  ],
};

const CheckIcon = ({ status }: { status: SocialCheck["status"] }) => {
  if (status === "ok") return <CircleCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden />;
  if (status === "warn") return <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" aria-hidden />;
  return <Ban className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600" aria-hidden />;
};

interface PreviewPaneProps {
  /** The record as it exists on the server; null for a post never saved. */
  savedPost: BlogPostResponse | null;
  savedStatus: BlogPostStatus | null;
  dirty: boolean;
  /** Present when the pane floats over the form, which then needs a way to dismiss it. */
  onClose?: () => void;
  className?: string;
}

/**
 * Shows the post the way each public surface renders it, using those same
 * components, driven by whatever is currently in the form.
 */
const PreviewPane = ({ savedPost, savedStatus, dirty, onClose, className }: PreviewPaneProps) => {
  const { watch, getValues } = useFormContext<BlogPostFormValues>();
  const tab = useEditorStore((state) => state.previewTab);
  const setTab = useEditorStore((state) => state.setPreviewTab);
  const device = useEditorStore((state) => state.previewDevice);
  const setDevice = useEditorStore((state) => state.setPreviewDevice);
  const jumpToField = useEditorStore((state) => state.jumpToField);
  const metrics = useMetricsStore();

  const [values, setValues] = useState(() => pickFormValues(getValues() as unknown as Record<string, unknown>));
  const [related, setRelated] = useState<BlogPostResponse[]>([]);
  const [platform, setPlatform] = useState<SharePlatform>("x");
  const [siteDefaultImage, setSiteDefaultImage] = useState<string | null>(null);
  const [shareImageDimensions, setShareImageDimensions] = useState<{ width: number; height: number } | null>(null);
  const [hover, setHover] = useState<HoverTarget | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);

  // Typing reaches the preview through a subscription with a short delay, so
  // the form is never re-rendered by the preview and vice versa.
  useEffect(() => {
    let timer: number | undefined;
    const subscription = watch(() => {
      window.clearTimeout(timer);
      timer = window.setTimeout(
        () => setValues(pickFormValues(getValues() as unknown as Record<string, unknown>)),
        150
      );
    });
    return () => {
      subscription.unsubscribe();
      window.clearTimeout(timer);
    };
  }, [watch, getValues]);

  const isExternal = Boolean(values.is_external);

  // An external article has no page of its own, so that tab cannot be shown.
  useEffect(() => {
    if (isExternal && tab === "post") setTab("card");
  }, [isExternal, tab, setTab]);

  // Related posts come from the public endpoint, for whatever is already saved.
  const relatedSlug = savedPost && savedStatus !== "draft" ? savedPost.slug : "";
  useEffect(() => {
    if (!relatedSlug) {
      setRelated([]);
      return;
    }
    let cancelled = false;
    apiService
      .getRelatedBlogPosts(relatedSlug)
      .then((items) => {
        if (!cancelled) setRelated(items);
      })
      .catch(() => {
        if (!cancelled) setRelated([]);
      });
    return () => {
      cancelled = true;
    };
  }, [relatedSlug]);

  useEffect(() => {
    let cancelled = false;
    apiService
      .getPublicSeoSettings()
      .then((seo) => {
        if (!cancelled) setSiteDefaultImage(seo?.og_image_url || OG_FALLBACK_IMAGE);
      })
      .catch(() => {
        if (!cancelled) setSiteDefaultImage(OG_FALLBACK_IMAGE);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const previewPost = useMemo(
    () =>
      buildPreviewPost(values, metrics, {
        id: savedPost?.id ?? null,
        published_at: savedPost?.published_at ?? null,
        created_at: savedPost?.created_at,
        updated_at: savedPost?.updated_at,
      }),
    [values, metrics, savedPost]
  );

  const image = shareImageSource(values);
  useEffect(() => {
    setShareImageDimensions(null);
  }, [image.url]);

  const frameWidth = tab === "social" ? SOCIAL_WIDTH : device === "mobile" ? MOBILE_WIDTH : DESKTOP_WIDTH;

  const content =
    tab === "post" ? (
      <BlogArticle
        post={previewPost}
        related={related}
        preview
        relatedEmpty={
          <div className="container mx-auto -mt-12 px-4 sm:px-6 lg:px-8">
            <section className="rounded-2xl border border-dashed border-gray-300 p-6 text-sm text-gray-500">
              Related posts appear here once the post is published.
            </section>
          </div>
        }
      />
    ) : tab === "card" ? (
      <section className="bg-white py-8">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
            <div data-preview-focus>
              <BlogCard post={previewPost} preview />
            </div>
          </div>
        </div>
      </section>
    ) : tab === "featured" ? (
      <section className="bg-white py-8">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div data-preview-focus>
            <FeaturedCard post={previewPost} preview />
          </div>
        </div>
      </section>
    ) : (
      <section className="bg-white p-6">
        <div data-preview-focus className="w-fit">
          <SocialCard
            platform={platform}
            title={shareTitle(values)}
            description={shareDescription(values)}
            slug={previewPost.slug}
            imageUrl={image.url}
            siteDefaultImage={siteDefaultImage}
            onImageLoad={setShareImageDimensions}
          />
        </div>
      </section>
    );

  const checks =
    tab === "social"
      ? evaluateSharing({
          title: shareTitle(values),
          description: shareDescription(values),
          imageSource: image.source,
          imageDimensions: shareImageDimensions,
        })
      : [];

  const hoverOffset = hover && stageRef.current
    ? {
        left: hover.left - stageRef.current.getBoundingClientRect().left,
        top: hover.top - stageRef.current.getBoundingClientRect().top,
      }
    : null;
  const fieldLabels = Object.fromEntries(
    Object.values(editTargets).flat().map((target) => [target.field, target.label])
  );

  return (
    <div className={cn("flex h-full min-h-0 flex-col bg-slate-100", className)}>
      <div className="shrink-0 space-y-2 border-b border-slate-200 bg-white px-3 py-2">
        <div className="flex items-center justify-between gap-2">
          <Tabs
            value={tab}
            onValueChange={(value) => setTab(value as PreviewTab)}
            className="gap-0"
          >
            <TabsList aria-label="Preview surface" className="h-8 bg-slate-100">
              {tabs.map((item) => (
                <TabsTrigger
                  key={item.value}
                  value={item.value}
                  disabled={item.value === "post" && isExternal}
                  title={
                    item.value === "post" && isExternal
                      ? "External articles open the source site, so there is no on-site article page."
                      : undefined
                  }
                  className="h-6 px-2 text-xs data-[state=active]:shadow-none"
                >
                  {item.label}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
          <div className="flex shrink-0 items-center gap-1">
            {tab === "social" ? null : (
              <div role="group" aria-label="Preview width" className="inline-flex rounded-md border border-slate-200 p-0.5">
                {(
                  [
                    { value: "desktop", label: "Desktop width", Icon: Monitor },
                    { value: "mobile", label: "Mobile width", Icon: Smartphone },
                  ] as const
                ).map(({ value, label, Icon }) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={device === value}
                    aria-label={label}
                    title={label}
                    onClick={() => setDevice(value)}
                    className={cn(
                      "flex h-7 w-7 items-center justify-center rounded transition",
                      device === value ? "bg-white text-slate-900 shadow-sm ring-1 ring-slate-200" : "text-slate-500 hover:text-slate-900"
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </button>
                ))}
              </div>
            )}
            {onClose ? (
              <button
                type="button"
                onClick={onClose}
                aria-label="Hide preview"
                className="flex h-8 w-8 items-center justify-center rounded-md text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
              >
                <X className="h-4 w-4" />
              </button>
            ) : null}
          </div>
        </div>

        <div className="flex items-center justify-between gap-2">
          {tab === "social" ? (
            <div role="group" aria-label="Share platform" className="flex gap-1">
              {sharePlatforms.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  aria-pressed={platform === item.value}
                  onClick={() => setPlatform(item.value)}
                  className={cn(
                    "rounded-full px-2.5 py-1 text-[11px] font-medium transition",
                    platform === item.value
                      ? "bg-slate-900 text-white"
                      : "border border-slate-200 bg-white text-slate-600 hover:text-slate-900"
                  )}
                >
                  {item.label}
                </button>
              ))}
            </div>
          ) : (
            <p className="inline-flex items-center gap-1.5 text-[11px] text-slate-500">
              <MousePointerClick className="h-3.5 w-3.5 shrink-0" aria-hidden />
              {isExternal && tab === "card"
                ? "External articles open the source site, so there is no on-site article page."
                : "Click anything in the preview to edit it."}
            </p>
          )}
          <div className="flex items-center gap-2">
            {dirty ? (
              <span
                title="The preview includes changes that are not saved yet."
                className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-700"
              >
                <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                Unsaved
              </span>
            ) : null}
            <DropdownMenu
              label="Edit from the preview"
              trigger={
                <>
                  <Pencil /> Edit
                </>
              }
              items={editTargets[tab].map((target) => ({
                label: target.label,
                onSelect: () => jumpToField(target.field),
              }))}
            />
          </div>
        </div>
      </div>

      <div
        className="relative flex-1 overflow-y-auto p-3"
        onScroll={() => {
          if (hover) setHover(null);
        }}
      >
        <div ref={stageRef} className="relative">
          <PreviewFrame
            width={frameWidth}
            // The article is a whole page; everything else is one card, shown as large as the pane allows.
            focusSelector={tab === "post" ? undefined : "[data-preview-focus]"}
            onPick={(field) => jumpToField(field)}
            onHover={setHover}
          >
            {content}
          </PreviewFrame>
          {hover && hoverOffset ? (
            <span
              aria-hidden
              style={{ left: hoverOffset.left, top: Math.max(0, hoverOffset.top - 24) }}
              className="pointer-events-none absolute z-10 rounded bg-slate-900 px-2 py-0.5 text-[11px] font-medium text-white shadow"
            >
              Edit {fieldLabels[hover.field]?.toLowerCase() ?? "field"}
            </span>
          ) : null}
        </div>

        {tab === "featured" ? (
          <p className="mx-auto mt-2 max-w-md text-center text-[11px] leading-snug text-slate-500">
            This is the hero only while it is the most recently published featured post. Otherwise it appears in
            the grid with a Featured badge.
          </p>
        ) : null}
        {tab === "social" ? (
          <p className="mx-auto mt-2 max-w-md text-center text-[11px] leading-snug text-slate-500">
            As composed by {platformNames[platform]}. Struck-through text is expected to be cut.
          </p>
        ) : null}
      </div>

      {tab === "social" ? (
        <ul aria-label="Sharing checks" className="max-h-52 shrink-0 space-y-1.5 overflow-y-auto border-t border-slate-200 bg-white px-3 py-2.5">
          {checks.map((check) => (
            <li key={check.id} className="flex items-start gap-2 text-xs leading-snug">
              <CheckIcon status={check.status} />
              <span className="text-slate-500">
                <span
                  className={cn(
                    "font-medium",
                    check.status === "bad" ? "text-rose-700" : check.status === "warn" ? "text-amber-700" : "text-slate-800"
                  )}
                >
                  {check.label}.
                </span>{" "}
                {check.detail}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
};

export default PreviewPane;
