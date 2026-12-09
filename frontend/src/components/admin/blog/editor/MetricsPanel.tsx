"use client";

import { useState } from "react";
import { Eye, Heart, Loader2, Pencil, RefreshCw, RotateCcw, Timer, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import EditorDialog from "./EditorDialog";
import { errorMessage } from "./errors";
import { useMetricsStore } from "./metricsStore";
import type { PostMetricsActions } from "./usePostMetrics";

const READING_TIME_MAX = 180;

const formatCount = (value: number) => {
  if (value < 1000) return String(value);
  const thousands = value / 1000;
  return `${thousands < 10 ? thousands.toFixed(1).replace(/\.0$/, "") : Math.round(thousands)}k`;
};

const formatClock = (timestamp: number | null) => {
  if (!timestamp) return null;
  return new Date(timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
};

type SourceTone = "auto" | "manual" | "live" | "off";

const sourceToneClass: Record<SourceTone, string> = {
  auto: "bg-slate-100 text-slate-600",
  manual: "bg-amber-100 text-amber-700",
  live: "bg-emerald-100 text-emerald-700",
  off: "bg-slate-100 text-slate-400",
};

const SourceBadge = ({ tone, children }: { tone: SourceTone; children: string }) => (
  <span
    className={cn(
      "rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
      sourceToneClass[tone]
    )}
  >
    {children}
  </span>
);

interface TileProps {
  label: string;
  icon: React.ReactNode;
  value: React.ReactNode;
  exact?: string;
  badge: React.ReactNode;
  note: React.ReactNode;
  onEdit?: () => void;
  editDisabled?: boolean;
  editLabel: string;
  children?: React.ReactNode;
}

const Tile = ({ label, icon, value, exact, badge, note, onEdit, editDisabled, editLabel, children }: TileProps) => (
  <div className="rounded-lg border border-slate-200 bg-white p-3">
    <div className="flex items-center justify-between gap-2">
      <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
        <span aria-hidden className="text-slate-400 [&_svg]:h-3.5 [&_svg]:w-3.5">
          {icon}
        </span>
        {label}
      </span>
      {badge}
    </div>
    <div className="mt-1 flex items-center justify-between gap-2">
      <span title={exact} className="text-xl font-semibold tabular-nums text-slate-900">
        {value}
      </span>
      {onEdit ? (
        <button
          type="button"
          onClick={onEdit}
          disabled={editDisabled}
          aria-label={editLabel}
          title={editLabel}
          className="flex h-7 w-7 items-center justify-center rounded-md text-slate-400 transition hover:bg-slate-100 hover:text-slate-900 disabled:pointer-events-none disabled:opacity-35"
        >
          <Pencil className="h-3.5 w-3.5" />
        </button>
      ) : null}
    </div>
    <p className="mt-0.5 text-[11px] leading-snug text-slate-500">{note}</p>
    {children}
  </div>
);

interface NumberEditorProps {
  id: string;
  label: string;
  defaultValue: string;
  min: number;
  max: number;
  hint: string;
  applyLabel: string;
  busy: boolean;
  onApply: (value: number) => void;
  onCancel: () => void;
}

const NumberEditor = ({ id, label, defaultValue, min, max, hint, applyLabel, busy, onApply, onCancel }: NumberEditorProps) => {
  const [text, setText] = useState(defaultValue);
  const parsed = Number(text);
  const valid = text.trim() !== "" && Number.isInteger(parsed) && parsed >= min && parsed <= max;

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (valid) onApply(parsed);
      }}
      className="mt-2 space-y-2 rounded-md border border-slate-200 bg-slate-50 p-2"
    >
      <label htmlFor={id} className="block text-xs font-medium text-slate-700">
        {label}
      </label>
      <Input
        id={id}
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        step={1}
        value={text}
        autoFocus
        aria-invalid={text !== "" && !valid}
        aria-describedby={`${id}-hint`}
        onChange={(event) => setText(event.target.value)}
      />
      <p id={`${id}-hint`} className="text-[11px] leading-snug text-slate-500">
        {hint}
      </p>
      <div className="flex justify-end gap-1.5">
        <Button type="button" variant="outline" size="sm" onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
        <Button type="submit" size="sm" disabled={!valid || busy}>
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
          {applyLabel}
        </Button>
      </div>
    </form>
  );
};

interface MetricsPanelProps {
  postId: number | null;
  actions: PostMetricsActions;
}

/**
 * Always on screen while the editor is open. Reading time is estimated live,
 * view and like counts come from the server, and each can be set by hand.
 */
const MetricsPanel = ({ postId, actions }: MetricsPanelProps) => {
  const { toast } = useToast();
  const overridden = useMetricsStore((state) => state.overridden);
  const storedMinutes = useMetricsStore((state) => state.readingTime);
  const pendingOverride = useMetricsStore((state) => state.pendingOverride);
  const estimate = useMetricsStore((state) => state.estimate);
  const viewCount = useMetricsStore((state) => state.viewCount);
  const likeCount = useMetricsStore((state) => state.likeCount);
  const tracked = useMetricsStore((state) => state.tracked);
  const loadState = useMetricsStore((state) => state.loadState);
  const fetchedAt = useMetricsStore((state) => state.fetchedAt);

  const [editing, setEditing] = useState<"reading" | "view_count" | "like_count" | null>(null);
  const [busy, setBusy] = useState(false);

  const manual = overridden || pendingOverride !== null;
  const minutes = overridden ? storedMinutes : (pendingOverride ?? estimate);

  const apply = async (work: () => Promise<void>, title: string, description: string) => {
    setBusy(true);
    try {
      await work();
      setEditing(null);
      toast({ title, description, variant: "success" });
    } catch (error) {
      toast({
        title: "Couldn&apos;t update the metric",
        description: errorMessage(error, "Nothing was changed. Please try again."),
        variant: "error",
      });
    } finally {
      setBusy(false);
    }
  };

  const countBadge = tracked ? <SourceBadge tone="live">Live</SourceBadge> : <SourceBadge tone="off">Not tracked</SourceBadge>;
  const countNote = tracked
    ? `Refreshed every 30 seconds while this editor is open.`
    : "Counted once the post is published.";

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-400">Metrics</h4>
        {tracked ? (
          <p className="flex items-center gap-1 text-[11px] text-slate-500" aria-live="polite">
            {loadState === "error" ? (
              <>
                <TriangleAlert className="h-3.5 w-3.5 text-amber-600" aria-hidden />
                <span className="text-amber-700">Couldn&apos;t refresh</span>
                <button
                  type="button"
                  onClick={() => void actions.refresh()}
                  className="font-medium text-slate-700 underline-offset-2 hover:underline"
                >
                  Retry
                </button>
              </>
            ) : loadState === "loading" ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
                <span>Refreshing...</span>
              </>
            ) : (
              <>
                <RefreshCw className="h-3.5 w-3.5" aria-hidden />
                <span>Updated {formatClock(fetchedAt)}</span>
              </>
            )}
          </p>
        ) : null}
      </div>

      <Tile
        label="Reading time"
        icon={<Timer />}
        value={
          <span>
            {minutes ?? "\u2013"}
            <span className="ml-1 text-sm font-normal text-slate-400">min</span>
          </span>
        }
        badge={manual ? <SourceBadge tone="manual">Manual</SourceBadge> : <SourceBadge tone="auto">Auto</SourceBadge>}
        note={
          manual
            ? overridden
              ? `Kept until you reset it. Automatic estimate: ${estimate ?? "none"}.`
              : "Applied when the post is first saved."
            : estimate
              ? "Estimated from the body at 200 words per minute."
              : "No body to estimate from. You can set it by hand."
        }
        onEdit={() => setEditing(editing === "reading" ? null : "reading")}
        editLabel="Set reading time by hand"
      >
        {editing === "reading" ? (
          <NumberEditor
            id="metric-reading-time"
            label="Reading time in minutes"
            defaultValue={String(minutes ?? "")}
            min={1}
            max={READING_TIME_MAX}
            hint="Kept until you reset it. Changes to the body will not replace it."
            applyLabel="Apply"
            busy={busy}
            onCancel={() => setEditing(null)}
            onApply={(value) =>
              void apply(
                () => actions.overrideReadingTime(value),
                "Reading time set",
                "It will stay at this value until you reset it."
              )
            }
          />
        ) : null}
      </Tile>

      {overridden ? (
        <button
          type="button"
          disabled={busy}
          onClick={() =>
            void apply(() => actions.resetReadingTime(), "Back to automatic", "Estimated from the body again.")
          }
          className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-600 underline-offset-2 hover:text-slate-900 hover:underline disabled:opacity-50"
        >
          <RotateCcw className="h-3 w-3" />
          Reset reading time to automatic
        </button>
      ) : null}

      <Tile
        label="Views"
        icon={<Eye />}
        value={formatCount(viewCount)}
        exact={`${viewCount.toLocaleString()} views`}
        badge={countBadge}
        note={countNote}
        onEdit={() => setEditing(editing === "view_count" ? null : "view_count")}
        editDisabled={!postId}
        editLabel="Correct the view count"
      >
        {editing === "view_count" ? (
          <NumberEditor
            id="metric-views"
            label="Views"
            defaultValue={String(viewCount)}
            min={0}
            max={1_000_000_000}
            hint="Replaces the current count. New visitor activity still adds on top."
            applyLabel="Apply"
            busy={busy}
            onCancel={() => setEditing(null)}
            onApply={(value) =>
              void apply(
                () => actions.correctCount("view_count", value),
                "View count updated",
                `Views are now ${value.toLocaleString()}.`
              )
            }
          />
        ) : null}
      </Tile>

      <Tile
        label="Likes"
        icon={<Heart />}
        value={formatCount(likeCount)}
        exact={`${likeCount.toLocaleString()} likes`}
        badge={countBadge}
        note={countNote}
        onEdit={() => setEditing(editing === "like_count" ? null : "like_count")}
        editDisabled={!postId}
        editLabel="Correct the like count"
      >
        {editing === "like_count" ? (
          <NumberEditor
            id="metric-likes"
            label="Likes"
            defaultValue={String(likeCount)}
            min={0}
            max={1_000_000_000}
            hint="Replaces the current count. New visitor activity still adds on top."
            applyLabel="Apply"
            busy={busy}
            onCancel={() => setEditing(null)}
            onApply={(value) =>
              void apply(
                () => actions.correctCount("like_count", value),
                "Like count updated",
                `Likes are now ${value.toLocaleString()}.`
              )
            }
          />
        ) : null}
      </Tile>

      <details className="text-[11px] leading-snug text-slate-500">
        <summary className="cursor-pointer font-medium text-slate-600">How these are counted</summary>
        <p className="mt-1">
          Automatic counting has gaps, which is why each value can be corrected: your own previews count as
          views, each browser can like once until its site data is cleared, and a failed tracking request is
          never retried.
        </p>
      </details>
    </div>
  );
};

export default MetricsPanel;

/** Collapsed form for narrow screens, where there is no side panel to pin the tiles to. */
export const MetricsStrip = ({ postId, actions }: MetricsPanelProps) => {
  const [open, setOpen] = useState(false);
  const minutes = useMetricsStore((state) =>
    state.overridden ? state.readingTime : (state.pendingOverride ?? state.estimate)
  );
  const viewCount = useMetricsStore((state) => state.viewCount);
  const likeCount = useMetricsStore((state) => state.likeCount);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Post metrics"
        className="inline-flex items-center gap-2 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-600 transition hover:border-slate-300 hover:text-slate-900"
      >
        <span className="tabular-nums">{minutes ?? "\u2013"} min</span>
        <span aria-hidden className="text-slate-300">
          |
        </span>
        <span className="tabular-nums">{formatCount(viewCount)} views</span>
        <span aria-hidden className="text-slate-300">
          |
        </span>
        <span className="tabular-nums">{formatCount(likeCount)} likes</span>
      </button>
      <EditorDialog open={open} onOpenChange={setOpen} title="Post metrics" widthClass="max-w-sm">
        <MetricsPanel postId={postId} actions={actions} />
      </EditorDialog>
    </>
  );
};
