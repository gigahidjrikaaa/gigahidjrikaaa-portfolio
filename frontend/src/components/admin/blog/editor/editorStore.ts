import { create } from "zustand";

export type PreviewTab = "post" | "card" | "featured" | "social";
export type PreviewDevice = "desktop" | "mobile";

/** Fields a click in the preview can jump to. Matches `data-field-id` in the form. */
export type EditorFieldId =
  | "title"
  | "slug"
  | "excerpt"
  | "content"
  | "cover_image_url"
  | "status"
  | "is_featured"
  | "category"
  | "tags"
  | "is_external"
  | "external_url"
  | "external_source"
  | "og_image_url"
  | "seo_title"
  | "seo_description"
  | "seo_keywords";

export type EditorSectionId = "content" | "publishing" | "seo";

type EditorUiState = {
  /** Uploads in flight; closing while one runs would lose the image. */
  pendingUploads: number;
  /** Set when a preview element is clicked; the form scrolls to that field. */
  jumpField: EditorFieldId | null;
  jumpNonce: number;
  previewOpen: boolean;
  previewTab: PreviewTab;
  previewDevice: PreviewDevice;
  /** Pane width in px. Persisted so the editor reopens the way it was left. */
  previewPaneWidth: number;
  addPendingUpload: (delta: number) => void;
  jumpToField: (field: EditorFieldId) => void;
  setPreviewOpen: (open: boolean) => void;
  setPreviewTab: (tab: PreviewTab) => void;
  setPreviewDevice: (device: PreviewDevice) => void;
  setPreviewPaneWidth: (width: number) => void;
};

const PREVIEW_TAB_KEY = "blog-editor-preview-tab";
const PREVIEW_DEVICE_KEY = "blog-editor-preview-device";
const PREVIEW_WIDTH_KEY = "blog-editor-preview-width";

export const MIN_PREVIEW_PANE_WIDTH = 320;
export const DEFAULT_PREVIEW_PANE_WIDTH = 440;

const readStored = <T extends string>(key: string, allowed: readonly T[], fallback: T): T => {
  if (typeof window === "undefined") return fallback;
  const stored = window.localStorage.getItem(key);
  return allowed.includes(stored as T) ? (stored as T) : fallback;
};

const initialUiState = () => ({
  pendingUploads: 0,
  jumpField: null,
  jumpNonce: 0,
  previewOpen: true,
  previewTab: readStored(PREVIEW_TAB_KEY, ["post", "card", "featured", "social"] as const, "post"),
  previewDevice: readStored(PREVIEW_DEVICE_KEY, ["desktop", "mobile"] as const, "desktop"),
  previewPaneWidth: (() => {
    if (typeof window === "undefined") return DEFAULT_PREVIEW_PANE_WIDTH;
    const raw = Number(window.localStorage.getItem(PREVIEW_WIDTH_KEY));
    return Number.isFinite(raw) && raw >= MIN_PREVIEW_PANE_WIDTH ? raw : DEFAULT_PREVIEW_PANE_WIDTH;
  })(),
});

/** Resets the shared store each time an editor opens. */
export const resetEditorStore = () => {
  useEditorStore.setState(initialUiState());
};

export const useEditorStore = create<EditorUiState>((set) => ({
  ...initialUiState(),
  addPendingUpload: (delta) =>
    set((state) => ({ pendingUploads: Math.max(0, state.pendingUploads + delta) })),
  jumpToField: (field) => set((state) => ({ jumpField: field, jumpNonce: state.jumpNonce + 1 })),
  setPreviewOpen: (open) => set({ previewOpen: open }),
  setPreviewTab: (tab) => {
    if (typeof window !== "undefined") window.localStorage.setItem(PREVIEW_TAB_KEY, tab);
    set({ previewTab: tab });
  },
  setPreviewDevice: (device) => {
    if (typeof window !== "undefined") window.localStorage.setItem(PREVIEW_DEVICE_KEY, device);
    set({ previewDevice: device });
  },
  setPreviewPaneWidth: (width) => {
    if (typeof window !== "undefined") window.localStorage.setItem(PREVIEW_WIDTH_KEY, String(width));
    set({ previewPaneWidth: width });
  },
}));
