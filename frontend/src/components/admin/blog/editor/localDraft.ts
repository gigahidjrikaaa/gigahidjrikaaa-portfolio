import type { BlogPostFormValues } from "./formValues";

export interface LocalDraft {
  payload: BlogPostFormValues;
  savedAt: string;
}

/** Same keys as before, so drafts saved by the previous editor are still restored. */
export const localDraftKey = (postId: number | null) => (postId ? `blog-draft-${postId}` : "blog-draft-new");

export function readLocalDraft(key: string): LocalDraft | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(key);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<LocalDraft>;
    if (!parsed.payload) return null;
    return {
      payload: parsed.payload as BlogPostFormValues,
      savedAt: typeof parsed.savedAt === "string" ? parsed.savedAt : new Date(0).toISOString(),
    };
  } catch {
    return null;
  }
}

export function writeLocalDraft(key: string, values: BlogPostFormValues): boolean {
  try {
    window.localStorage.setItem(key, JSON.stringify({ payload: values, savedAt: new Date().toISOString() }));
    return true;
  } catch {
    // Quota exceeded or storage blocked: the editor still works, it just cannot keep a local copy.
    return false;
  }
}

export function removeLocalDraft(key: string) {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Nothing to clean up if storage is unavailable.
  }
}
