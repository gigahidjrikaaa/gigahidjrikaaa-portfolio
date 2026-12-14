"use client";

import { deleteConfirmation, useConfirm } from "@/components/admin/ConfirmProvider";

import Image from "next/image";
import { useEffect, useState } from "react";
import { adminApi, StoryResponse } from "@/services/api";
import AdminModal from "@/components/admin/AdminModal";
import AdminField from "@/components/admin/form/AdminField";
import FormSection from "@/components/admin/form/FormSection";
import ToggleRow from "@/components/admin/form/ToggleRow";
import { inputClass, textareaClass, invalidClass } from "@/components/admin/form/styles";
import { useToast } from "@/components/ui/toast";
import { saveErrorDescription } from "@/lib/saveError";
import { cn } from "@/lib/utils";
import {
  ArrowDown,
  ArrowUp,
  Image as ImageIcon,
  Loader2,
  Plus,
} from "lucide-react";

const EMPTY_FORM = {
  title: "",
  caption: "",
  image_url: "",
  thumbnail_url: "",
  is_featured: false,
  display_order: 0,
};

/** Where each form value lives in the DOM, so validation can scroll to it. */
const FIELD_IDS: Record<string, string> = {
  title: "story-title",
  image_url: "story-image",
};

const FIELD_LABELS: Record<string, string> = {
  title: "Title",
  image_url: "Image URL",
};

const rowTextButton =
  "rounded-md px-2 py-1 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/20";
const iconButton =
  "flex h-8 w-8 items-center justify-center rounded-md transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/20";

function RowsSkeleton() {
  return (
    <div aria-hidden className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
      {[0, 1, 2, 3].map((row) => (
        <div key={row} className="flex items-center gap-4 px-5 py-4">
          <div className="h-12 w-12 shrink-0 animate-pulse rounded-lg bg-slate-200" />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="h-4 w-1/3 animate-pulse rounded bg-slate-200" />
            <div className="h-3 w-1/4 animate-pulse rounded bg-slate-100" />
          </div>
          <div className="h-4 w-16 animate-pulse rounded bg-slate-100" />
        </div>
      ))}
    </div>
  );
}

const StoriesManagement = () => {
  const { toast } = useToast();
  const confirmDialog = useConfirm();
  const [stories, setStories] = useState<StoryResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [editingStory, setEditingStory] = useState<StoryResponse | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [snapshot, setSnapshot] = useState(JSON.stringify(EMPTY_FORM));
  const [errors, setErrors] = useState<Record<string, string>>({});

  const dirty = isModalOpen && JSON.stringify(formData) !== snapshot;

  const clearError = (key: string) =>
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });

  const fetchStories = async () => {
    setLoadError("");
    try {
      setLoading(true);
      const data = await adminApi.getStories();
      setStories(data);
    } catch {
      setLoadError("Could not load stories. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStories();
  }, []);

  const openAdd = () => {
    const next = { ...EMPTY_FORM, display_order: stories.length };
    setEditingStory(null);
    setFormData(next);
    setSnapshot(JSON.stringify(next));
    setErrors({});
    setIsModalOpen(true);
  };

  const openEdit = (story: StoryResponse) => {
    const next = {
      title: story.title || "",
      caption: story.caption || "",
      image_url: story.image_url,
      thumbnail_url: story.thumbnail_url || "",
      is_featured: story.is_featured,
      display_order: story.display_order,
    };
    setEditingStory(story);
    setFormData(next);
    setSnapshot(JSON.stringify(next));
    setErrors({});
    setIsModalOpen(true);
  };

  const handleCancel = async () => {
    if (dirty) {
      const discard = await confirmDialog({
        title: "Discard these changes?",
        description: "What you entered in this form has not been saved.",
        confirmLabel: "Discard",
      });
      if (!discard) return;
    }
    setIsModalOpen(false);
  };

  const handleDelete = async (id: number) => {
    if (!(await confirmDialog(deleteConfirmation("story")))) return;
    try {
      await adminApi.deleteStory(id);
      setStories((prev) => prev.filter((s) => s.id !== id));
      toast({ variant: "success", title: "Story deleted" });
    } catch (error) {
      toast({
        variant: "error",
        title: "Could not delete the story",
        description: saveErrorDescription(error, "Try again in a moment."),
      });
    }
  };

  const focusField = (id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    el.focus();
  };

  const handleSave = async () => {
    const nextErrors: Record<string, string> = {};
    if (!formData.title.trim()) nextErrors.title = "Give the story a short title.";
    if (!formData.image_url.trim()) nextErrors.image_url = "Add the image URL. The story needs an image to show.";

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      const keys = Object.keys(nextErrors);
      toast({
        variant: "error",
        title: `${keys.length} ${keys.length === 1 ? "field needs" : "fields need"} attention`,
        description: keys.map((key) => FIELD_LABELS[key]).join(", "),
      });
      focusField(FIELD_IDS[keys[0]]);
      return;
    }

    setSaving(true);
    try {
      if (editingStory) {
        const updated = await adminApi.updateStory(editingStory.id, formData);
        setStories((prev) => prev.map((s) => (s.id === editingStory.id ? updated : s)));
        toast({ variant: "success", title: "Story updated" });
      } else {
        const created = await adminApi.createStory(formData);
        setStories((prev) => [...prev, created]);
        toast({ variant: "success", title: "Story added" });
      }
      setIsModalOpen(false);
    } catch (error) {
      toast({
        variant: "error",
        title: editingStory ? "Could not update the story" : "Could not add the story",
        description: saveErrorDescription(error),
      });
    } finally {
      setSaving(false);
    }
  };

  const handleMove = async (index: number, direction: number) => {
    const newIndex = index + direction;
    if (newIndex < 0 || newIndex >= stories.length) return;
    const reordered = [...stories];
    [reordered[index], reordered[newIndex]] = [reordered[newIndex], reordered[index]];
    try {
      const updated = await Promise.all(
        reordered.map((s, i) => adminApi.updateStory(s.id, { ...s, display_order: i }))
      );
      setStories(updated);
    } catch {
      toast({ variant: "error", title: "Could not reorder stories", description: "Try again in a moment." });
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-semibold text-slate-900">Stories and BTS photos</h2>
          <p className="mt-1 text-sm text-slate-500">
            Behind the scenes moments shown on your stories page. Use the arrows to set the order.
          </p>
        </div>
        <button
          onClick={openAdd}
          className="inline-flex h-10 shrink-0 items-center gap-2 rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white transition hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/20"
        >
          <Plus className="h-4 w-4" aria-hidden />
          Add story
        </button>
      </div>

      {/* Load error */}
      {loadError && (
        <div className="flex items-center justify-between gap-4 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4">
          <p className="text-sm text-rose-700">{loadError}</p>
          <button
            onClick={fetchStories}
            className="shrink-0 rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-sm font-medium text-rose-700 transition hover:bg-rose-100"
          >
            Retry
          </button>
        </div>
      )}

      {/* Loading skeleton */}
      {loading && !loadError && <RowsSkeleton />}

      {/* Empty state */}
      {!loading && !loadError && stories.length === 0 && (
        <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-4 sm:flex-row sm:items-center">
          <p className="text-sm text-slate-500">No stories yet. Add your first behind the scenes photo.</p>
          <button
            onClick={openAdd}
            className="inline-flex h-10 shrink-0 items-center gap-2 rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white transition hover:bg-slate-800"
          >
            <Plus className="h-4 w-4" aria-hidden />
            Add story
          </button>
        </div>
      )}

      {/* Rows */}
      {!loading && !loadError && stories.length > 0 && (
        <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
          {stories.map((story, index) => (
            <div key={story.id} className="flex items-center gap-4 px-4 py-3 sm:px-5">
              <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-slate-100">
                {story.thumbnail_url || story.image_url ? (
                  <Image
                    fill
                    src={(story.thumbnail_url || story.image_url) as string}
                    alt=""
                    className="object-cover"
                    sizes="48px"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center">
                    <ImageIcon className="h-5 w-5 text-slate-400" aria-hidden />
                  </div>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="truncate text-sm font-semibold text-slate-900">{story.title || "Untitled"}</p>
                  {story.is_featured && (
                    <span className="shrink-0 text-xs font-medium text-emerald-700">Featured</span>
                  )}
                </div>
                <p className="truncate text-xs text-slate-500">{story.caption || "No caption"}</p>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <button
                  onClick={() => handleMove(index, -1)}
                  disabled={index === 0}
                  aria-label="Move story up"
                  className={iconButton}
                >
                  <ArrowUp className="h-4 w-4 text-slate-500" aria-hidden />
                </button>
                <button
                  onClick={() => handleMove(index, 1)}
                  disabled={index === stories.length - 1}
                  aria-label="Move story down"
                  className={iconButton}
                >
                  <ArrowDown className="h-4 w-4 text-slate-500" aria-hidden />
                </button>
                <button onClick={() => openEdit(story)} className={cn(rowTextButton, "text-slate-600 hover:bg-slate-50 hover:text-slate-900")}>
                  Edit
                </button>
                <button onClick={() => handleDelete(story.id)} className={cn(rowTextButton, "text-rose-600 hover:bg-rose-50")}>
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal */}
      {isModalOpen && (
        <AdminModal
          title={editingStory ? "Edit story" : "Add story"}
          description={editingStory ? "Update the details of this story." : "Add a behind the scenes photo or moment."}
          onClose={() => setIsModalOpen(false)}
          size="md"
          dirty={dirty}
          footer={
            <>
              <button
                type="button"
                onClick={() => void handleCancel()}
                disabled={saving}
                className="h-10 rounded-lg px-4 text-sm font-medium text-slate-600 transition hover:text-slate-900 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
                {saving ? "Saving..." : editingStory ? "Save changes" : "Add story"}
              </button>
            </>
          }
        >
          <div className="space-y-6">
            <FormSection id="story-details" title="Story">
              <div className="space-y-4">
                <AdminField id="story-title" label="Title" required error={errors.title}>
                  {({ id, describedBy, invalid }) => (
                    <input
                      id={id}
                      type="text"
                      value={formData.title}
                      onChange={(e) => {
                        setFormData((f) => ({ ...f, title: e.target.value }));
                        clearError("title");
                      }}
                      aria-describedby={describedBy}
                      aria-invalid={invalid}
                      disabled={saving}
                      className={cn(inputClass, invalid && invalidClass)}
                    />
                  )}
                </AdminField>

                <AdminField id="story-caption" label="Caption" optional hint="A short note shown under the photo on the stories page.">
                  {({ id, describedBy }) => (
                    <textarea
                      id={id}
                      value={formData.caption}
                      onChange={(e) => setFormData((f) => ({ ...f, caption: e.target.value }))}
                      rows={3}
                      aria-describedby={describedBy}
                      disabled={saving}
                      className={textareaClass}
                    />
                  )}
                </AdminField>
              </div>
            </FormSection>

            <FormSection id="story-image" title="Image">
              <div className="space-y-4">
                <AdminField id="story-image" label="Image URL" required error={errors.image_url} hint="The full photo shown when someone opens the story.">
                  {({ id, describedBy, invalid }) => (
                    <input
                      id={id}
                      type="url"
                      value={formData.image_url}
                      onChange={(e) => {
                        setFormData((f) => ({ ...f, image_url: e.target.value }));
                        clearError("image_url");
                      }}
                      aria-describedby={describedBy}
                      aria-invalid={invalid}
                      disabled={saving}
                      className={cn(inputClass, invalid && invalidClass)}
                    />
                  )}
                </AdminField>

                <AdminField id="story-thumb" label="Thumbnail URL" optional hint="A smaller preview. The main image is used when this is empty.">
                  {({ id, describedBy }) => (
                    <input
                      id={id}
                      type="url"
                      value={formData.thumbnail_url}
                      onChange={(e) => setFormData((f) => ({ ...f, thumbnail_url: e.target.value }))}
                      aria-describedby={describedBy}
                      disabled={saving}
                      className={inputClass}
                    />
                  )}
                </AdminField>
              </div>
            </FormSection>

            <FormSection id="story-visibility" title="Visibility">
              <ToggleRow
                label="Featured"
                description="Highlights this story on the stories page."
                checked={formData.is_featured}
                onChange={(checked) => setFormData((f) => ({ ...f, is_featured: checked }))}
                disabled={saving}
              />
            </FormSection>
          </div>
        </AdminModal>
      )}
    </div>
  );
};

export default StoriesManagement;
