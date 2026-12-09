"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { FieldErrors } from "react-hook-form";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { zodResolver } from "@hookform/resolvers/zod";
import { FormProvider, useForm, useFormContext } from "react-hook-form";
import { Clock } from "lucide-react";
import { adminApi, type BlogPostResponse, type BlogPostWritePayload, type ScrapeResult } from "@/services/api";
import { useToast } from "@/components/ui/toast";
import { estimateReadingTime, slugify } from "@/lib/blogContent";
import ImportFromUrl from "@/components/admin/ImportFromUrl";
import ImportPlatformModal from "@/components/admin/ImportPlatformModal";
import {
  AutosaveControllerBridge,
  findUnsavedLocalChanges,
  type AutosaveController,
  type AutosaveSnapshot,
  type LocalDraftWithDiff,
} from "./AutosaveControllerBridge";
import {
  blogPostSchema,
  emptyFormValues,
  formFieldNames,
  formValuesFromPost,
  pickFormValues,
  sameFormValues,
  toAutosavePayload,
  toPayload,
  type BlogPostFormValues,
  type BlogPostStatus,
} from "./formValues";
import { localDraftKey, readLocalDraft, removeLocalDraft, writeLocalDraft } from "./localDraft";
import {
  MIN_PREVIEW_PANE_WIDTH,
  resetEditorStore,
  useEditorStore,
  type EditorFieldId,
} from "./editorStore";
import { resetMetricsStore, syncMetricsFromPost, useMetricsStore } from "./metricsStore";
import { usePostMetrics } from "./usePostMetrics";
import { useMediaQuery } from "./useMediaQuery";
import { ConfirmDialog } from "./EditorDialog";
import EditorDialog from "./EditorDialog";
import EditorFooter from "./EditorFooter";
import EditorHeader from "./EditorHeader";
import EditorNav, { SectionChips } from "./EditorNav";
import MetricsPanel, { MetricsStrip } from "./MetricsPanel";
import ContentSection from "./sections/ContentSection";
import PublishingSection from "./sections/PublishingSection";
import SeoSection from "./sections/SeoSection";
import PreviewPane from "./preview/PreviewPane";

const IDLE_AUTOSAVE: AutosaveSnapshot = { state: "idle", savedAt: null, message: null };

/** Human names for the fields, for the "these need attention" message. */
const fieldLabels: Record<string, string> = {
  title: "Title",
  slug: "Slug",
  excerpt: "Excerpt",
  content: "Body",
  category: "Category",
  tags: "Tags",
  cover_image_url: "Cover image",
  og_image_url: "Share image",
  seo_title: "SEO title",
  seo_description: "SEO description",
  seo_keywords: "SEO keywords",
  status: "Status",
  external_url: "Original URL",
  external_source: "Source",
};

const statusOf = (value?: string | null): BlogPostStatus | null =>
  value === "draft" || value === "published" || value === "coming_soon" ? value : null;

const formatSavedAt = (iso: string) => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "an earlier session";
  return date.toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
};

/** Only the fields an import knows about are replaced; everything else is kept. */
const applyImportedData = (current: BlogPostFormValues, data: ScrapeResult["data"]): BlogPostFormValues => {
  const next = { ...current };
  const text = (value: unknown): string | null => (typeof value === "string" && value.trim() ? value : null);

  const fields: [keyof BlogPostFormValues, unknown][] = [
    ["title", data.title],
    ["slug", data.slug],
    ["excerpt", data.excerpt],
    ["category", data.category],
    ["cover_image_url", data.cover_image_url],
    ["external_url", data.external_url],
    ["external_source", data.external_source],
  ];
  for (const [name, value] of fields) {
    const resolved = text(value);
    if (resolved) Object.assign(next, { [name]: resolved });
  }
  const tags = Array.isArray(data.tags) && data.tags.length > 0 ? data.tags.map(String).join("; ") : text(data.tags);
  if (tags) next.tags = tags;
  if (data.is_external) next.is_external = true;

  return next;
};

/** Brings the reading-time estimate along as the body changes. */
const MetricsSync = () => {
  const { watch, getValues } = useFormContext<BlogPostFormValues>();

  useEffect(() => {
    const update = () => {
      const next = estimateReadingTime(getValues("content"));
      if (useMetricsStore.getState().estimate !== next) useMetricsStore.getState().setEstimate(next);
    };
    update();
    const subscription = watch((_values, { name }) => {
      if (!name || name === "content") update();
    });
    return () => subscription.unsubscribe();
  }, [watch, getValues]);

  return null;
};

/**
 * Fills the slug from the title while the post has never been saved. A saved
 * post keeps its address: changing it would break links to the old one.
 */
const SlugAutofill = ({ active }: { active: boolean }) => {
  const { watch, getValues, setValue, formState } = useFormContext<BlogPostFormValues>();
  const lastTitleRef = useRef(getValues("title") ?? "");
  const slugHasErrorRef = useRef(false);
  slugHasErrorRef.current = Boolean(formState.errors.slug);

  useEffect(() => {
    if (!active) return;
    const subscription = watch((_values, { name }) => {
      const title = getValues("title") ?? "";
      // A reset (restore, import) starts over without touching the slug.
      if (name === undefined) {
        lastTitleRef.current = title;
        return;
      }
      if (name !== "title") return;
      const slug = (getValues("slug") ?? "").trim();
      if (!slug || slug === slugify(lastTitleRef.current)) {
        setValue("slug", slugify(title), { shouldValidate: slugHasErrorRef.current });
      }
      lastTitleRef.current = title;
    });
    return () => subscription.unsubscribe();
  }, [active, watch, getValues, setValue]);

  return null;
};

interface BlogPostEditorModalProps {
  /** The saved post to edit, or null for a new one. */
  post: BlogPostResponse | null;
  /** Pre-filled data from a platform import. Applied once, for new posts only. */
  importedData?: ScrapeResult["data"] | null;
  onSave: (payload: BlogPostWritePayload) => Promise<void>;
  onClose: () => void;
}

/**
 * The blog post editor: section navigation with pinned metrics, the form, and
 * a live preview, in a near-fullscreen dialog. Mount it while it is open.
 */
const BlogPostEditorModal = ({ post, importedData, onSave, onClose }: BlogPostEditorModalProps) => {
  const { toast } = useToast();
  const hasSideNav = useMediaQuery("(min-width: 1024px)");
  const hasThreePanes = useMediaQuery("(min-width: 1280px)");

  const serverValues = useRef(post ? formValuesFromPost(post) : emptyFormValues()).current;
  const serverStatus = statusOf(post?.status);
  const localKey = localDraftKey(post?.id ?? null);
  const tracked = Boolean(post && post.status === "published" && !post.is_external);

  // A never-saved post starts from the imported data, or from what was left in
  // this browser. A saved post is only offered its local changes later.
  const initialValues = useMemo<BlogPostFormValues>(() => {
    if (post) return serverValues;
    if (importedData) return applyImportedData(emptyFormValues(), importedData);
    const draft = readLocalDraft(localDraftKey(null));
    return draft ? pickFormValues(draft.payload as unknown as Record<string, unknown>) : emptyFormValues();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const restoredDraftAtOpen =
    !post && !importedData && !sameFormValues(initialValues, emptyFormValues());

  // Per-open state lives in shared stores, so they are reset every time.
  useEffect(() => {
    resetEditorStore();
    resetMetricsStore(tracked);
    if (post) syncMetricsFromPost(post);
    if (restoredDraftAtOpen) {
      toast({
        title: "Draft restored",
        description: "Unsaved work from this browser was brought back.",
        variant: "info",
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const metricsActions = usePostMetrics(post?.id ?? null);

  const form = useForm<BlogPostFormValues>({
    resolver: zodResolver(blogPostSchema),
    mode: "onTouched",
    defaultValues: initialValues,
  });
  const { handleSubmit, reset, getValues } = form;

  const [loadedContent, setLoadedContent] = useState(initialValues.content ?? "");
  const [dirty, setDirty] = useState(() => !sameFormValues(initialValues, serverValues));
  const [autosave, setAutosave] = useState<AutosaveSnapshot>(IDLE_AUTOSAVE);
  const [closePrompt, setClosePrompt] = useState(false);
  const [restorePrompt, setRestorePrompt] = useState<LocalDraftWithDiff | null>(null);
  const [importDialog, setImportDialog] = useState<"url" | "platform" | null>(null);
  const [discarding, setDiscarding] = useState(false);

  const baselineRef = useRef(serverValues);
  const autosaveControllerRef = useRef<AutosaveController | null>(null);
  const scrollContainerRef = useRef<HTMLFormElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const importDialogRef = useRef(importDialog);
  importDialogRef.current = importDialog;

  const previewOpen = useEditorStore((state) => state.previewOpen);
  const setPreviewOpen = useEditorStore((state) => state.setPreviewOpen);
  const previewPaneWidth = useEditorStore((state) => state.previewPaneWidth);
  const setPreviewPaneWidth = useEditorStore((state) => state.setPreviewPaneWidth);
  const jumpField = useEditorStore((state) => state.jumpField);
  const jumpNonce = useEditorStore((state) => state.jumpNonce);
  const jumpToField = useEditorStore((state) => state.jumpToField);
  const pendingUploads = useEditorStore((state) => state.pendingUploads);
  const saving = form.formState.isSubmitting;

  /**
   * A failed save: name every field that still blocks it and bring the first
   * one into view. The fields themselves show their messages and turn red.
   */
  const onInvalid = (failed: FieldErrors<BlogPostFormValues>) => {
    const blocked = formFieldNames.filter((name) => failed[name]);
    if (blocked.length === 0) return;
    const labels = blocked.map((name) => fieldLabels[name] ?? name);
    toast({
      title: blocked.length === 1 ? `${labels[0]} needs attention` : `${blocked.length} fields need attention`,
      description: labels.join(", "),
      variant: "error",
    });
    jumpToField(blocked[0] as EditorFieldId);
  };

  // A saved post may still carry changes from an earlier session in this browser.
  useEffect(() => {
    if (post) setRestorePrompt(findUnsavedLocalChanges(post.id, serverValues));
  }, [post, serverValues]);

  // Initial focus: the title, without scrolling away from the top of the form.
  // On a touch screen the dialog itself takes focus, because focusing a field
  // there opens the keyboard. On close, focus goes back to whatever opened the
  // editor.
  useEffect(() => {
    const previousFocus = document.activeElement as HTMLElement | null;
    const timer = window.setTimeout(() => {
      const target = window.matchMedia("(pointer: coarse)").matches
        ? dialogRef.current
        : dialogRef.current?.querySelector<HTMLElement>("#title");
      target?.focus({ preventScroll: true });
    }, 60);
    return () => {
      window.clearTimeout(timer);
      previousFocus?.focus?.({ preventScroll: true });
    };
  }, []);

  const onDirtyChange = useCallback((next: boolean) => setDirty(next), []);
  const onSnapshot = useCallback((snapshot: AutosaveSnapshot) => setAutosave(snapshot), []);

  const closeNow = useCallback(() => {
    autosaveControllerRef.current?.cancel();
    onClose();
  }, [onClose]);

  const discardChanges = useCallback(async () => {
    const controller = autosaveControllerRef.current;
    controller?.cancel();

    // A draft autosaves to the server as you type. What is already there is
    // saved and stays; only changes still waiting here are thrown away.
    if (post?.id && serverStatus === "draft") {
      setDiscarding(true);
      try {
        const persisted = baselineRef.current;
        // A request already on its way cannot be stopped, so let it land first.
        await controller?.flush();
        if (baselineRef.current !== persisted) {
          await adminApi.updateBlogPost(post.id, toAutosavePayload(persisted));
        }
      } catch {
        setDiscarding(false);
        toast({
          title: "Couldn't discard the changes",
          description: "The draft still holds the latest text. Try again, or remove it by hand.",
          variant: "error",
        });
        return;
      }
    }

    removeLocalDraft(localKey);
    setClosePrompt(false);
    closeNow();
  }, [baselineRef, closeNow, localKey, post?.id, serverStatus, toast]);

  const keepLocalDraftAndClose = useCallback(() => {
    // The last keystrokes may be newer than the autosaved copy.
    writeLocalDraft(localKey, pickFormValues(getValues() as unknown as Record<string, unknown>));
    setClosePrompt(false);
    closeNow();
  }, [closeNow, getValues, localKey]);

  // A draft that finishes autosaving, or an edit that is undone back to what is
  // saved, leaves the prompt with nothing to ask about.
  useEffect(() => {
    if (!dirty) setClosePrompt(false);
  }, [dirty]);

  const requestClose = useCallback(() => {
    // A dialog opened from inside the editor handles its own Escape.
    if (importDialogRef.current) return;
    if (pendingUploads > 0) {
      toast({
        title: "An image is still uploading",
        description: "Wait for it to finish before closing.",
        variant: "info",
      });
      return;
    }
    if (dirty) {
      setClosePrompt(true);
      return;
    }
    closeNow();
  }, [closeNow, dirty, pendingUploads, toast]);

  const onValid = async (values: BlogPostFormValues) => {
    const controller = autosaveControllerRef.current;
    controller?.cancel();
    useMetricsStore.getState().setPollPaused(true);
    const payload = toPayload(values);

    try {
      // Let an autosave already on the wire land first, so nothing older overwrites the save.
      await controller?.flush();
      // A reading time set before the first save travels with that save.
      if (!post?.id) {
        const pendingOverride = useMetricsStore.getState().pendingOverride;
        if (pendingOverride !== null) {
          payload.reading_time_minutes = pendingOverride;
          payload.reading_time_overridden = true;
        }
      }
      await onSave(payload);
      removeLocalDraft(localKey);
      onClose();
    } catch {
      // The list already explained why. Stay open so nothing that was typed is lost.
    } finally {
      useMetricsStore.getState().setPollPaused(false);
    }
  };

  const submitRef = useRef<() => void>(() => undefined);
  submitRef.current = () => void handleSubmit(onValid, onInvalid)();
  const save = useCallback(() => submitRef.current(), []);

  // Ctrl/Cmd+S saves. Ctrl/Cmd+Shift+P toggles the preview.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey)) return;
      const key = event.key.toLowerCase();
      if (key === "s") {
        event.preventDefault();
        submitRef.current();
      } else if (key === "p" && event.shiftKey) {
        event.preventDefault();
        setPreviewOpen(!useEditorStore.getState().previewOpen);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [setPreviewOpen]);

  // Leaving the page with changes needs a warning; the dialog cannot ask.
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  // Click-to-edit: bring the field into view, focus it and make it noticeable.
  useEffect(() => {
    if (!jumpField || jumpNonce === 0) return;
    if (!hasThreePanes) setPreviewOpen(false);
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const frame = window.requestAnimationFrame(() => {
      const target = dialogRef.current?.querySelector<HTMLElement>(`[data-field-id="${jumpField}"]`);
      if (!target) return;
      target.scrollIntoView({ block: "center", behavior: reduceMotion ? "auto" : "smooth" });
      const control = target.querySelector<HTMLElement>(
        "input:not([type='file']):not([type='hidden']), textarea, [contenteditable='true'], [role='group'] button, [role='switch']"
      );
      (control ?? target).focus?.({ preventScroll: true });
      target.classList.add("editor-field-flash");
      window.setTimeout(() => target.classList.remove("editor-field-flash"), 1200);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [jumpField, jumpNonce, hasThreePanes, setPreviewOpen]);

  const restoreLocal = () => {
    if (!restorePrompt) return;
    reset(restorePrompt.values);
    setLoadedContent(restorePrompt.values.content ?? "");
    setRestorePrompt(null);
  };

  const importInto = (data: ScrapeResult["data"]) => {
    const next = applyImportedData(
      pickFormValues(getValues() as unknown as Record<string, unknown>),
      data
    );
    reset(next);
    setLoadedContent(next.content ?? "");
    setImportDialog(null);
    toast({ title: "Imported", description: "Review the filled-in fields before saving.", variant: "success" });
  };

  const startResize = (event: React.PointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    const startX = event.clientX;
    const startWidth = previewPaneWidth;
    document.body.style.cursor = "col-resize";
    const onMove = (move: PointerEvent) => {
      const maxWidth = Math.max(MIN_PREVIEW_PANE_WIDTH, window.innerWidth * 0.55);
      const next = Math.min(maxWidth, Math.max(MIN_PREVIEW_PANE_WIDTH, startWidth + (startX - move.clientX)));
      setPreviewPaneWidth(Math.round(next));
    };
    const onUp = () => {
      document.body.style.cursor = "";
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  // Where this post's autosave is allowed to write decides what "not saved" means.
  const serverAutosaves = Boolean(post?.id && serverStatus === "draft");

  return (
    <DialogPrimitive.Root open onOpenChange={(open) => !open && requestClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <DialogPrimitive.Content
          ref={dialogRef}
          onOpenAutoFocus={(event) => event.preventDefault()}
          onCloseAutoFocus={(event) => event.preventDefault()}
          className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-white outline-none data-[state=open]:animate-in data-[state=open]:fade-in-0 sm:inset-2 sm:rounded-2xl sm:shadow-2xl"
        >
          <FormProvider {...form}>
            <AutosaveControllerBridge
              postId={post?.id ?? null}
              serverStatus={serverStatus}
              baselineRef={baselineRef}
              onDirtyChange={onDirtyChange}
              onSnapshot={onSnapshot}
              controllerRef={autosaveControllerRef}
            />
            <MetricsSync />
            <SlugAutofill active={!post} />

            <EditorHeader
              mode={post ? "edit" : "new"}
              serverStatus={serverStatus}
              autosave={autosave}
              saving={saving}
              previewOpen={previewOpen}
              onTogglePreview={() => setPreviewOpen(!previewOpen)}
              onImportFromUrl={() => setImportDialog("url")}
              onImportFromPlatform={() => setImportDialog("platform")}
              onSave={save}
              onRequestClose={requestClose}
              onRetryAutosave={() => autosaveControllerRef.current?.retry()}
            />

            <div className="relative flex min-h-0 flex-1">
              {hasSideNav ? (
                <aside className="flex w-[224px] shrink-0 flex-col border-r border-slate-200 bg-slate-50">
                  <div className="flex-1 overflow-y-auto p-3">
                    <EditorNav scrollContainerRef={scrollContainerRef} />
                  </div>
                  <div className="shrink-0 border-t border-slate-200 p-3">
                    <MetricsPanel postId={post?.id ?? null} actions={metricsActions} />
                  </div>
                </aside>
              ) : null}

              <div className="relative flex min-w-0 flex-1 flex-col bg-white">
                {hasSideNav ? null : (
                  <div className="shrink-0 border-b border-slate-200 bg-white px-4 py-2">
                    <SectionChips scrollContainerRef={scrollContainerRef} />
                  </div>
                )}

                <form
                  ref={scrollContainerRef}
                  noValidate
                  onSubmit={(event) => {
                    event.preventDefault();
                    // Forms in the dialogs opened from here (link, embed, import)
                    // are portalled, but React still bubbles their submit events
                    // to this form. Only a real submit of this form saves.
                    if (event.target !== event.currentTarget) return;
                    submitRef.current();
                  }}
                  className="relative flex-1 overflow-y-auto"
                >
                  <div className="mx-auto max-w-3xl space-y-12 px-5 py-6 lg:px-8">
                    {restorePrompt ? (
                      <div
                        role="status"
                        className="flex flex-wrap items-center gap-3 rounded-lg border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-800"
                      >
                        <Clock className="h-4 w-4 shrink-0" aria-hidden />
                        <span className="min-w-0 flex-1">
                          Unsaved changes from {formatSavedAt(restorePrompt.savedAt)} were found in this browser.
                        </span>
                        <button
                          type="button"
                          onClick={restoreLocal}
                          className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-700"
                        >
                          Restore
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            removeLocalDraft(localKey);
                            setRestorePrompt(null);
                          }}
                          className="rounded-md border border-sky-200 bg-white px-3 py-1.5 text-xs font-semibold text-sky-800 transition hover:bg-sky-100"
                        >
                          Discard them
                        </button>
                      </div>
                    ) : null}

                    <ContentSection loadedContent={loadedContent} savedPost={Boolean(post)} />
                    <PublishingSection />
                    <SeoSection />
                  </div>
                </form>
              </div>

              {previewOpen && hasThreePanes ? (
                <div className="relative shrink-0 border-l border-slate-200" style={{ width: previewPaneWidth }}>
                  <div
                    role="separator"
                    aria-orientation="vertical"
                    aria-label="Resize preview. Use the left and right arrow keys."
                    tabIndex={0}
                    onPointerDown={startResize}
                    onKeyDown={(event) => {
                      if (event.key === "ArrowLeft") setPreviewPaneWidth(previewPaneWidth + 16);
                      if (event.key === "ArrowRight") {
                        setPreviewPaneWidth(Math.max(MIN_PREVIEW_PANE_WIDTH, previewPaneWidth - 16));
                      }
                    }}
                    className="absolute -left-1 top-0 z-10 h-full w-2 cursor-col-resize outline-none after:absolute after:left-1/2 after:top-1/2 after:h-10 after:w-0.5 after:-translate-x-1/2 after:-translate-y-1/2 after:rounded-full after:bg-slate-300 hover:after:bg-slate-900 focus-visible:after:bg-slate-900"
                  />
                  <div className="h-full">
                    <PreviewPane savedPost={post} savedStatus={serverStatus} dirty={dirty} />
                  </div>
                </div>
              ) : null}

              {previewOpen && !hasThreePanes ? (
                <div className="absolute inset-y-0 right-0 z-30 flex w-full flex-col border-l border-slate-200 bg-white shadow-[-16px_0_40px_rgba(15,23,42,0.18)] sm:w-[62%] sm:max-w-[640px]">
                  <PreviewPane
                    savedPost={post}
                    savedStatus={serverStatus}
                    dirty={dirty}
                    onClose={() => setPreviewOpen(false)}
                  />
                </div>
              ) : null}
            </div>

            <EditorFooter
              saving={saving}
              dirty={dirty}
              serverStatus={serverStatus}
              onSave={save}
              onRequestClose={requestClose}
              metricsSlot={
                hasSideNav ? undefined : <MetricsStrip postId={post?.id ?? null} actions={metricsActions} />
              }
            />
          </FormProvider>

          {importDialog === "url" ? (
            <EditorDialog
              open
              onOpenChange={(open) => !open && setImportDialog(null)}
              title="Import from a URL"
              description="Analyzes the page and fills in the title, summary, category, tags and image."
              widthClass="max-w-2xl"
            >
              <ImportFromUrl contentType="blog_article" onImport={importInto} />
            </EditorDialog>
          ) : null}

          {importDialog === "platform" ? (
            <ImportPlatformModal
              onImport={(_platform, data) => importInto(data)}
              onClose={() => setImportDialog(null)}
            />
          ) : null}

          <ConfirmDialog
            open={closePrompt}
            title="You have unsaved changes"
            description={
              post
                ? serverAutosaves
                  ? "The latest changes are not saved yet. The rest of the draft is. You can keep a copy in this browser and pick it up next time you open this post."
                  : "Nothing here has reached the site. You can keep a copy in this browser and pick it up next time you open this post."
                : "Nothing has been saved yet. You can keep a copy in this browser and pick it up next time you start a new post."
            }
            cancelLabel="Keep editing"
            secondary={{ label: discarding ? "Discarding..." : "Discard", onSelect: () => void discardChanges() }}
            confirmLabel="Close and keep a local draft"
            onCancel={() => setClosePrompt(false)}
            onConfirm={keepLocalDraftAndClose}
          />
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
};

export default BlogPostEditorModal;
