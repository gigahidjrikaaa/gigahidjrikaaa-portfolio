"use client";

import { deleteConfirmation, useConfirm } from "@/components/admin/ConfirmProvider";

import { ReactNode, useCallback, useEffect, useState } from "react";
import { adminApi, TestimonialResponse } from "@/services/api";
import { inputClass } from "@/components/admin/form/styles";
import { useToast } from "@/components/ui/toast";
import { saveErrorDescription } from "@/lib/saveError";
import { cn } from "@/lib/utils";
import { ExternalLink, Loader2, Search } from "lucide-react";

// ─── Status ───────────────────────────────────────────────────────────────────

const STATUS_LABELS: Record<string, string> = {
  pending: "Pending",
  approved: "Approved",
  rejected: "Rejected",
};

const statusTextClass = (status: string) =>
  status === "approved" ? "text-xs font-medium text-emerald-700" : "text-xs font-medium text-slate-500";

const statusOf = (item: TestimonialResponse) => item.status ?? "approved";

const rowTextButton =
  "rounded-md px-2 py-1 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/20 disabled:opacity-40";

// ─── Skeleton ─────────────────────────────────────────────────────────────────

function RowsSkeleton() {
  return (
    <div aria-hidden className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
      {[0, 1, 2, 3].map((row) => (
        <div key={row} className="flex items-start gap-4 px-5 py-4">
          <div className="h-10 w-10 shrink-0 animate-pulse rounded-full bg-slate-200" />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="h-4 w-1/4 animate-pulse rounded bg-slate-200" />
            <div className="h-3 w-1/3 animate-pulse rounded bg-slate-100" />
            <div className="h-3 w-2/3 animate-pulse rounded bg-slate-100" />
          </div>
          <div className="h-4 w-24 animate-pulse rounded bg-slate-100" />
        </div>
      ))}
    </div>
  );
}

// ─── Row ──────────────────────────────────────────────────────────────────────

function TestimonialRow({
  item,
  busy,
  onApprove,
  onReject,
  onDelete,
}: {
  item: TestimonialResponse;
  busy: boolean;
  onApprove?: () => void;
  onReject?: () => void;
  onDelete: () => void;
}) {
  const status = statusOf(item);

  return (
    <div className="flex items-start gap-4 px-4 py-4 sm:px-5">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-100 text-sm font-semibold text-slate-600">
        {item.name.charAt(0)}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <p className="text-sm font-semibold text-slate-900">{item.name}</p>
          <span className={statusTextClass(status)}>{STATUS_LABELS[status] ?? status}</span>
          {busy && <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-400" aria-label="Working" />}
        </div>
        <p className="mt-0.5 text-xs text-slate-500">
          {item.role}
          {item.company ? `, ${item.company}` : ""}
          {item.rating ? ` · ${item.rating} / 5` : ""}
          {` · Submitted ${new Date(item.created_at).toLocaleDateString("en-US", {
            year: "numeric",
            month: "short",
            day: "numeric",
          })}`}
        </p>
        <blockquote className="mt-2 line-clamp-2 text-sm leading-relaxed text-slate-600">
          &ldquo;{item.content}&rdquo;
        </blockquote>
        <p className="mt-1 truncate text-xs text-slate-400">
          {item.submitter_email || "No submitter email"}
          {item.project_relation ? ` · ${item.project_relation}` : ""}
        </p>
      </div>

      <div className="flex shrink-0 flex-col items-end gap-1 sm:flex-row sm:items-center">
        {item.linkedin_url && (
          <a
            href={item.linkedin_url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Open LinkedIn profile"
            className="flex h-8 w-8 items-center justify-center rounded-md text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          >
            <ExternalLink className="h-4 w-4" aria-hidden />
          </a>
        )}
        {onApprove && (
          <button onClick={onApprove} disabled={busy} className={cn(rowTextButton, "text-emerald-700 hover:bg-emerald-50")}>
            {status === "rejected" ? "Restore" : "Approve"}
          </button>
        )}
        {onReject && (
          <button onClick={onReject} disabled={busy} className={cn(rowTextButton, "text-slate-600 hover:bg-slate-50 hover:text-slate-900")}>
            Reject
          </button>
        )}
        <button onClick={onDelete} disabled={busy} className={cn(rowTextButton, "text-rose-600 hover:bg-rose-50")}>
          Delete
        </button>
      </div>
    </div>
  );
}

// ─── Group ────────────────────────────────────────────────────────────────────

function StatusGroup({
  title,
  count,
  emptyText,
  highlight,
  children,
}: {
  title: string;
  count: number;
  emptyText: string;
  highlight?: boolean;
  children: ReactNode;
}) {
  return (
    <section>
      <div className="mb-2 flex items-center gap-2">
        <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
        <span
          className={cn(
            "flex h-5 min-w-[1.25rem] items-center justify-center rounded-full px-1.5 text-xs font-semibold",
            highlight && count > 0 ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-600"
          )}
        >
          {count}
        </span>
      </div>
      {count === 0 ? (
        <p className="px-1 text-sm text-slate-500">{emptyText}</p>
      ) : (
        <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
          {children}
        </div>
      )}
    </section>
  );
}

// ─── Main ─────────────────────────────────────────────────────────────────────

const TestimonialsManagement = () => {
  const { toast } = useToast();
  const confirmDialog = useConfirm();
  const [all, setAll] = useState<TestimonialResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [actionLoading, setActionLoading] = useState<number | null>(null);
  const [search, setSearch] = useState("");

  const reload = useCallback(async () => {
    setLoadError("");
    try {
      setLoading(true);
      const data = await adminApi.adminGetAllTestimonials();
      setAll(data);
    } catch {
      setLoadError("Could not load testimonials. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  const act = async (id: number, fn: () => Promise<unknown>) => {
    setActionLoading(id);
    try {
      await fn();
      await reload();
    } catch (error) {
      toast({
        variant: "error",
        title: "Could not update the testimonial",
        description: saveErrorDescription(error, "Try again in a moment."),
      });
    } finally {
      setActionLoading(null);
    }
  };

  const handleDelete = async (item: TestimonialResponse) => {
    if (!(await confirmDialog(deleteConfirmation("testimonial")))) return;
    await act(item.id, () => adminApi.adminDeleteTestimonial(item.id));
  };

  const normalizedSearch = search.trim().toLowerCase();
  const matches = (item: TestimonialResponse) =>
    !normalizedSearch ||
    [item.name, item.role, item.company, item.content, item.submitter_email, item.project_relation]
      .filter(Boolean)
      .some((value) => String(value).toLowerCase().includes(normalizedSearch));

  const pending = all.filter((t) => statusOf(t) === "pending" && matches(t));
  const approved = all.filter((t) => statusOf(t) === "approved" && matches(t));
  const rejected = all.filter((t) => statusOf(t) === "rejected" && matches(t));
  const searching = normalizedSearch.length > 0;

  return (
    <div className="space-y-8">
      {/* Search */}
      {all.length > 6 && (
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
          <input
            id="testimonial-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, role, company or text"
            aria-label="Search testimonials"
            className={cn(inputClass, "pl-9")}
          />
        </div>
      )}

      {/* Load error */}
      {loadError && (
        <div className="flex items-center justify-between gap-4 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4">
          <p className="text-sm text-rose-700">{loadError}</p>
          <button
            onClick={() => void reload()}
            className="shrink-0 rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-sm font-medium text-rose-700 transition hover:bg-rose-100"
          >
            Retry
          </button>
        </div>
      )}

      {/* Loading skeleton */}
      {loading && !loadError && <RowsSkeleton />}

      {/* Empty state */}
      {!loading && !loadError && all.length === 0 && (
        <p className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-4 text-sm text-slate-500">
          No testimonials yet. They appear here when visitors submit one.
        </p>
      )}

      {/* Groups */}
      {!loading && !loadError && all.length > 0 && (
        searching ? (
          pending.length + approved.length + rejected.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-4 text-sm text-slate-500">
              No testimonials match your search.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
              {[...pending, ...approved, ...rejected].map((item) => (
                <TestimonialRow
                  key={item.id}
                  item={item}
                  busy={actionLoading === item.id}
                  onApprove={
                    statusOf(item) !== "approved"
                      ? () => act(item.id, () => adminApi.adminApproveTestimonial(item.id))
                      : undefined
                  }
                  onReject={
                    statusOf(item) !== "rejected"
                      ? () => act(item.id, () => adminApi.adminRejectTestimonial(item.id))
                      : undefined
                  }
                  onDelete={() => void handleDelete(item)}
                />
              ))}
            </div>
          )
        ) : (
          <div className="space-y-8">
            {/* Pending */}
            <StatusGroup
              title="Pending review"
              count={pending.length}
              emptyText="No pending testimonials. All caught up."
              highlight
            >
              {pending.map((item) => (
                <TestimonialRow
                  key={item.id}
                  item={item}
                  busy={actionLoading === item.id}
                  onApprove={() => act(item.id, () => adminApi.adminApproveTestimonial(item.id))}
                  onReject={() => act(item.id, () => adminApi.adminRejectTestimonial(item.id))}
                  onDelete={() => void handleDelete(item)}
                />
              ))}
            </StatusGroup>

            {/* Approved */}
            <StatusGroup title="Approved" count={approved.length} emptyText="No approved testimonials yet.">
              {approved.map((item) => (
                <TestimonialRow
                  key={item.id}
                  item={item}
                  busy={actionLoading === item.id}
                  onReject={() => act(item.id, () => adminApi.adminRejectTestimonial(item.id))}
                  onDelete={() => void handleDelete(item)}
                />
              ))}
            </StatusGroup>

            {/* Rejected */}
            <StatusGroup title="Rejected" count={rejected.length} emptyText="No rejected testimonials.">
              {rejected.map((item) => (
                <TestimonialRow
                  key={item.id}
                  item={item}
                  busy={actionLoading === item.id}
                  onApprove={() => act(item.id, () => adminApi.adminApproveTestimonial(item.id))}
                  onDelete={() => void handleDelete(item)}
                />
              ))}
            </StatusGroup>
          </div>
        )
      )}
    </div>
  );
};

export default TestimonialsManagement;
