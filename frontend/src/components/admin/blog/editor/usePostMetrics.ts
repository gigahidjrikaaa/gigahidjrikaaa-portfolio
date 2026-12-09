"use client";

import { useCallback, useEffect } from "react";
import { adminApi, type BlogPostMetrics, type BlogPostWritePayload } from "@/services/api";
import { syncMetricsFromPost, useMetricsStore } from "./metricsStore";

export const METRICS_POLL_MS = 30_000;

export interface PostMetricsActions {
  refresh: () => Promise<void>;
  /** Pins the reading time. On a post that was never saved it waits for the first save. */
  overrideReadingTime: (minutes: number) => Promise<void>;
  resetReadingTime: () => Promise<void>;
  correctCount: (kind: "view_count" | "like_count", value: number) => Promise<void>;
}

/**
 * Keeps the metrics store current while the editor is open, and exposes the
 * only three ways a metric can be changed by hand.
 */
export function usePostMetrics(postId: number | null): PostMetricsActions {
  // Load fresh counters as soon as an existing post is opened.
  useEffect(() => {
    if (!postId) return;
    let cancelled = false;

    const load = async () => {
      if (useMetricsStore.getState().loadState !== "ready") {
        useMetricsStore.getState().setLoadState("loading");
      }
      try {
        const metrics = await adminApi.getBlogPostMetrics(postId);
        if (!cancelled) useMetricsStore.getState().sync(metrics);
      } catch {
        // Whatever is already on screen stays; it is never replaced by blanks.
        if (cancelled) return;
        if (useMetricsStore.getState().loadState !== "ready") {
          useMetricsStore.getState().setLoadState("error");
        }
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [postId]);

  const refresh = useCallback(async () => {
    if (!postId) return;
    try {
      const metrics = await adminApi.getBlogPostMetrics(postId);
      useMetricsStore.getState().sync(metrics);
    } catch {
      useMetricsStore.getState().setLoadState("error");
    }
  }, [postId]);

  // Poll, but only where the server is actually counting, only while the tab
  // is visible, and never in the middle of a save.
  useEffect(() => {
    if (!postId) return;
    let inFlight = false;

    const tick = async () => {
      const store = useMetricsStore.getState();
      if (store.pollPaused || !store.tracked || document.visibilityState === "hidden" || inFlight) return;
      inFlight = true;
      try {
        await refresh();
      } finally {
        inFlight = false;
      }
    };

    const timer = window.setInterval(() => void tick(), METRICS_POLL_MS);
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") void tick();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [postId, refresh]);

  /** Applies one metric change on its own and adopts the server's answer. */
  const patch = useCallback(
    async (payload: BlogPostWritePayload) => {
      if (!postId) return;
      const updated = await adminApi.updateBlogPost(postId, payload);
      syncMetricsFromPost(updated);
    },
    [postId]
  );

  const overrideReadingTime = useCallback(
    async (minutes: number) => {
      if (!postId) {
        useMetricsStore.getState().setPendingOverride(minutes);
        return;
      }
      await patch({ reading_time_minutes: minutes, reading_time_overridden: true });
    },
    [postId, patch]
  );

  const resetReadingTime = useCallback(async () => {
    if (!postId) {
      useMetricsStore.getState().setPendingOverride(null);
      return;
    }
    await patch({ reading_time_overridden: false });
  }, [postId, patch]);

  const correctCount = useCallback(
    async (kind: "view_count" | "like_count", value: number) => {
      await patch({ [kind]: value });
    },
    [patch]
  );

  return { refresh, overrideReadingTime, resetReadingTime, correctCount };
}

export type { BlogPostMetrics };
