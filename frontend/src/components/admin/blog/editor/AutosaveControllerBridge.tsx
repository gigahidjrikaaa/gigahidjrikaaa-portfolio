"use client";

import { useCallback, useEffect, useRef, type MutableRefObject } from "react";
import { useFormContext } from "react-hook-form";
import { adminApi } from "@/services/api";
import { blogPostAutosaveSchema, pickFormValues, sameFormValues, toAutosavePayload, type BlogPostFormValues, type BlogPostStatus } from "./formValues";
import { localDraftKey, readLocalDraft, removeLocalDraft, writeLocalDraft } from "./localDraft";

export type AutosaveState = "idle" | "local" | "saving" | "saved" | "invalid" | "error";

export interface AutosaveSnapshot {
  state: AutosaveState;
  /** When the last server autosave completed. */
  savedAt: Date | null;
  /** Why autosave is waiting, when the state is `invalid`. */
  message: string | null;
}

export interface AutosaveController {
  /** Wait for any autosave already on the wire, so a save cannot be overtaken by older content. */
  flush: () => Promise<void>;
  /** Drop the pending timer. Does not abort a request already sent. */
  cancel: () => void;
  retry: () => void;
}

const AUTOSAVE_DELAY_MS = 1200;

interface AutosaveControllerProps {
  postId: number | null;
  /** Status of the record on the server, which is what decides where autosave may write. */
  serverStatus: BlogPostStatus | null;
  /** The values as loaded. Anything different from these counts as a change. */
  baselineRef: MutableRefObject<BlogPostFormValues>;
  onDirtyChange: (dirty: boolean) => void;
  onSnapshot: (snapshot: AutosaveSnapshot) => void;
  controllerRef: MutableRefObject<AutosaveController | null>;
}

/**
 * Where changes are kept:
 *  - new post, published or coming soon: this browser only, until an explicit save
 *  - saved draft: the server, after validation
 *
 * Once a draft's content has reached the server it stops counting as an
 * unsaved change; only its status and address always wait for Save.
 *
 * Renders nothing. It lives inside the form provider and reacts to changes
 * through a subscription, so typing never re-renders the editor because of it.
 */
const AutosaveControllerBridge = ({
  postId,
  serverStatus,
  baselineRef,
  onDirtyChange,
  onSnapshot,
  controllerRef,
}: AutosaveControllerProps) => {
  const { watch, getValues } = useFormContext<BlogPostFormValues>();
  const timerRef = useRef<number | undefined>(undefined);
  const inFlightRef = useRef<Promise<unknown> | null>(null);
  const dirtyRef = useRef(false);

  const serverAutosavesRef = useRef(false);
  serverAutosavesRef.current = Boolean(postId && serverStatus === "draft");
  const postIdRef = useRef(postId);
  postIdRef.current = postId;
  const keyRef = useRef(localDraftKey(postId));
  keyRef.current = localDraftKey(postId);

  const run = useCallback(async () => {
    const values = pickFormValues(getValues() as unknown as Record<string, unknown>);
    const stored = writeLocalDraft(keyRef.current, values);
    const targetId = postIdRef.current;

    if (!serverAutosavesRef.current || !targetId) {
      onSnapshot({ state: stored ? "local" : "idle", savedAt: null, message: null });
      return;
    }

    const parsed = blogPostAutosaveSchema.safeParse(values);
    if (!parsed.success) {
      onSnapshot({ state: "invalid", savedAt: null, message: parsed.error.issues[0]?.message ?? null });
      return;
    }

    onSnapshot({ state: "saving", savedAt: null, message: null });
    const previous = inFlightRef.current;
    const task = (async () => {
      if (previous) await previous.catch(() => undefined);
      await adminApi.updateBlogPost(targetId, toAutosavePayload(values));
    })();
    inFlightRef.current = task;

    try {
      await task;
      // The server now holds this content, so there is nothing unsaved left to restore.
      removeLocalDraft(keyRef.current);
      // Only the address and the status wait for an explicit save. Everything
      // else is saved now, so it no longer counts as an unsaved change.
      baselineRef.current = { ...values, slug: baselineRef.current.slug, status: baselineRef.current.status };
      const dirty = !sameFormValues(
        pickFormValues(getValues() as unknown as Record<string, unknown>),
        baselineRef.current
      );
      dirtyRef.current = dirty;
      onDirtyChange(dirty);
      onSnapshot({ state: "saved", savedAt: new Date(), message: null });
    } catch {
      onSnapshot({ state: "error", savedAt: null, message: null });
    } finally {
      if (inFlightRef.current === task) inFlightRef.current = null;
    }
  }, [baselineRef, getValues, onDirtyChange, onSnapshot]);

  useEffect(() => {
    const subscription = watch(() => {
      const values = pickFormValues(getValues() as unknown as Record<string, unknown>);
      const dirty = !sameFormValues(values, baselineRef.current);
      if (dirty !== dirtyRef.current) {
        dirtyRef.current = dirty;
        onDirtyChange(dirty);
      }
      if (!dirty) return;

      window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => void run(), AUTOSAVE_DELAY_MS);
    });
    return () => {
      subscription.unsubscribe();
      window.clearTimeout(timerRef.current);
    };
  }, [watch, getValues, baselineRef, onDirtyChange, run]);

  useEffect(() => {
    controllerRef.current = {
      flush: async () => {
        window.clearTimeout(timerRef.current);
        await (inFlightRef.current ?? Promise.resolve()).catch(() => undefined);
      },
      cancel: () => window.clearTimeout(timerRef.current),
      retry: () => void run(),
    };
    return () => {
      controllerRef.current = null;
    };
  }, [controllerRef, run]);

  return null;
};

/** A saved post may still have unsaved changes from an earlier session in this browser. */
export function findUnsavedLocalChanges(
  postId: number | null,
  serverValues: BlogPostFormValues
): LocalDraftWithDiff | null {
  if (!postId) return null;
  const draft = readLocalDraft(localDraftKey(postId));
  if (!draft) return null;
  const values = pickFormValues(draft.payload as unknown as Record<string, unknown>);
  if (sameFormValues(values, serverValues)) {
    removeLocalDraft(localDraftKey(postId));
    return null;
  }
  return { savedAt: draft.savedAt, values };
}

export interface LocalDraftWithDiff {
  savedAt: string;
  values: BlogPostFormValues;
}

export { AutosaveControllerBridge };
