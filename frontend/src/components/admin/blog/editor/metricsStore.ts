import { create } from "zustand";
import { BlogPostMetrics, BlogPostResponse } from "@/services/api";

export type MetricsLoadState = "idle" | "loading" | "ready" | "error";

export type MetricsState = {
  /** Reading time as stored on the post: automatic, or manual while `overridden`. */
  readingTime: number | null;
  overridden: boolean;
  /** Live estimate from the body being typed, mirroring the server's formula. */
  estimate: number | null;
  /** A manual value on a post that has never been saved; sent with its first save. */
  pendingOverride: number | null;
  viewCount: number;
  likeCount: number;
  /** True when the server actually counts visits for this post. */
  tracked: boolean;
  loadState: MetricsLoadState;
  updatedAt: string | null;
  /** When this browser last received counters. Drives the "Updated" line. */
  fetchedAt: number | null;
  /** Set while a save is running so a poll cannot race it. */
  pollPaused: boolean;
  sync: (metrics: Pick<BlogPostMetrics, "reading_time_minutes" | "reading_time_overridden" | "view_count" | "like_count" | "updated_at">) => void;
  setEstimate: (estimate: number | null) => void;
  setPendingOverride: (minutes: number | null) => void;
  setTracked: (tracked: boolean) => void;
  setLoadState: (state: MetricsLoadState) => void;
  setPollPaused: (paused: boolean) => void;
};

const initialMetrics = () => ({
  readingTime: null,
  overridden: false,
  estimate: null,
  pendingOverride: null,
  viewCount: 0,
  likeCount: 0,
  tracked: false,
  loadState: "idle" as MetricsLoadState,
  updatedAt: null,
  fetchedAt: null,
  pollPaused: false,
});

/**
 * Zustand rather than React state: the panel, the preview and the save
 * handler all read these, and a 30s poll must not re-render the whole editor.
 */
export const useMetricsStore = create<MetricsState>((set) => ({
  ...initialMetrics(),
  sync: (metrics) =>
    set({
      readingTime: metrics.reading_time_minutes ?? null,
      overridden: Boolean(metrics.reading_time_overridden),
      viewCount: metrics.view_count ?? 0,
      likeCount: metrics.like_count ?? 0,
      updatedAt: metrics.updated_at ?? null,
      fetchedAt: Date.now(),
      loadState: "ready",
    }),
  setEstimate: (estimate) => set({ estimate }),
  setPendingOverride: (minutes) => set({ pendingOverride: minutes }),
  setTracked: (tracked) => set({ tracked }),
  setLoadState: (loadState) => set({ loadState }),
  setPollPaused: (paused) => set({ pollPaused: paused }),
}));

export const resetMetricsStore = (tracked: boolean) => {
  useMetricsStore.setState({ ...initialMetrics(), tracked });
};

export const syncMetricsFromPost = (post: BlogPostResponse) => {
  useMetricsStore.getState().sync({
    reading_time_minutes: post.reading_time_minutes ?? null,
    reading_time_overridden: Boolean(post.reading_time_overridden),
    view_count: post.view_count ?? 0,
    like_count: post.like_count ?? 0,
    updated_at: post.updated_at,
  });
};

/** What the reading-time tile shows, and where that number comes from. */
export const displayedReadingTime = (state: MetricsState) => {
  if (state.overridden) return { minutes: state.readingTime, manual: true };
  if (state.pendingOverride !== null) return { minutes: state.pendingOverride, manual: true };
  return { minutes: state.estimate, manual: false };
};
