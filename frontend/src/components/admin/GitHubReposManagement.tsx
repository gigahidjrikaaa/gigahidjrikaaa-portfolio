"use client";

import { deleteConfirmation, useConfirm } from "@/components/admin/ConfirmProvider";

import { useEffect, useState } from "react";
import {
  adminApi,
  HighlightedGitHubRepoBase,
  HighlightedGitHubRepoResponse,
} from "@/services/api";
import AdminModal from "@/components/admin/AdminModal";
import AdminField from "@/components/admin/form/AdminField";
import FormSection from "@/components/admin/form/FormSection";
import ToggleRow from "@/components/admin/form/ToggleRow";
import { inputClass, invalidClass } from "@/components/admin/form/styles";
import { useToast } from "@/components/ui/toast";
import { saveErrorDescription } from "@/lib/saveError";
import { cn } from "@/lib/utils";
import { ArrowDown, ArrowUp, Loader2, Plus } from "lucide-react";

const EMPTY_FORM: HighlightedGitHubRepoBase = {
  owner: "gigahidjrikaaa",
  repo_name: "",
  is_active: true,
  display_order: 0,
};

/** Where each form value lives in the DOM, so validation can scroll to it. */
const FIELD_IDS: Record<string, string> = {
  owner: "repo-owner",
  repo_name: "repo-name",
};

const FIELD_LABELS: Record<string, string> = {
  owner: "Owner",
  repo_name: "Repository name",
};

const rowTextButton =
  "rounded-md px-2 py-1 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/20";
const iconButton =
  "flex h-8 w-8 items-center justify-center rounded-md transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/20";

function RowsSkeleton() {
  return (
    <div aria-hidden className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
      {[0, 1, 2].map((row) => (
        <div key={row} className="flex items-center gap-4 px-5 py-4">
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

const GitHubReposManagement = () => {
  const { toast } = useToast();
  const confirmDialog = useConfirm();
  const [repos, setRepos] = useState<HighlightedGitHubRepoResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRepo, setEditingRepo] = useState<HighlightedGitHubRepoResponse | null>(null);
  const [formData, setFormData] = useState<HighlightedGitHubRepoBase>(EMPTY_FORM);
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

  const fetchRepos = async () => {
    setLoadError("");
    try {
      setLoading(true);
      const data = await adminApi.getAdminHighlightedGitHubRepos();
      setRepos(data);
    } catch {
      setLoadError("Could not load highlighted repositories. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRepos();
  }, []);

  const openAdd = () => {
    const next = { ...EMPTY_FORM, display_order: repos.length };
    setEditingRepo(null);
    setFormData(next);
    setSnapshot(JSON.stringify(next));
    setErrors({});
    setIsModalOpen(true);
  };

  const openEdit = (repo: HighlightedGitHubRepoResponse) => {
    const next = {
      owner: repo.owner,
      repo_name: repo.repo_name,
      is_active: repo.is_active,
      display_order: repo.display_order,
    };
    setEditingRepo(repo);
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
    if (!(await confirmDialog(deleteConfirmation("highlighted repository")))) {
      return;
    }

    try {
      await adminApi.deleteHighlightedGitHubRepo(id);
      setRepos((prev) => prev.filter((repo) => repo.id !== id));
      toast({ variant: "success", title: "Highlighted repository removed" });
    } catch (error) {
      toast({
        variant: "error",
        title: "Could not remove the highlighted repository",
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
    if (!formData.owner.trim()) nextErrors.owner = "Add the GitHub owner, e.g. gigahidjrikaaa.";
    if (!formData.repo_name.trim()) nextErrors.repo_name = "Add the repository name exactly as it is on GitHub.";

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
      if (editingRepo) {
        const updated = await adminApi.updateHighlightedGitHubRepo(editingRepo.id, formData);
        setRepos((prev) => prev.map((repo) => (repo.id === editingRepo.id ? updated : repo)));
        toast({ variant: "success", title: "Highlighted repository updated" });
      } else {
        const created = await adminApi.createHighlightedGitHubRepo(formData);
        setRepos((prev) => [...prev, created]);
        toast({ variant: "success", title: "Highlighted repository added" });
      }
      setIsModalOpen(false);
    } catch (error) {
      toast({
        variant: "error",
        title: "Could not save the repository",
        description: saveErrorDescription(error, "Make sure this owner and repository pair is not already added, then try again."),
      });
    } finally {
      setSaving(false);
    }
  };

  const handleMove = async (index: number, direction: number) => {
    const newIndex = index + direction;
    if (newIndex < 0 || newIndex >= repos.length) {
      return;
    }

    const reordered = [...repos];
    [reordered[index], reordered[newIndex]] = [reordered[newIndex], reordered[index]];

    try {
      const updated = await Promise.all(
        reordered.map((repo, order) =>
          adminApi.updateHighlightedGitHubRepo(repo.id, { display_order: order })
        )
      );
      setRepos(updated);
      toast({ variant: "success", title: "Display order updated" });
    } catch {
      toast({ variant: "error", title: "Could not reorder highlighted repositories", description: "Try again in a moment." });
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-semibold text-slate-900">Highlighted GitHub repositories</h2>
          <p className="mt-1 text-sm text-slate-500">
            Repositories pinned here appear first in the highlighted section of your site.
          </p>
        </div>
        <button
          onClick={openAdd}
          className="inline-flex h-10 shrink-0 items-center gap-2 rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white transition hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/20"
        >
          <Plus className="h-4 w-4" aria-hidden />
          Add highlight
        </button>
      </div>

      {/* Load error */}
      {loadError && (
        <div className="flex items-center justify-between gap-4 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4">
          <p className="text-sm text-rose-700">{loadError}</p>
          <button
            onClick={fetchRepos}
            className="shrink-0 rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-sm font-medium text-rose-700 transition hover:bg-rose-100"
          >
            Retry
          </button>
        </div>
      )}

      {/* Loading skeleton */}
      {loading && !loadError && <RowsSkeleton />}

      {/* Empty state */}
      {!loading && !loadError && repos.length === 0 && (
        <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-4 sm:flex-row sm:items-center">
          <p className="text-sm text-slate-500">No highlighted repositories yet. Add the first one to pin it on your site.</p>
          <button
            onClick={openAdd}
            className="inline-flex h-10 shrink-0 items-center gap-2 rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white transition hover:bg-slate-800"
          >
            <Plus className="h-4 w-4" aria-hidden />
            Add highlight
          </button>
        </div>
      )}

      {/* Rows */}
      {!loading && !loadError && repos.length > 0 && (
        <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
          {repos.map((repo, index) => (
            <div key={repo.id} className="flex items-center gap-4 px-4 py-3 sm:px-5">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="truncate text-sm font-semibold text-slate-900">
                    {repo.owner}/{repo.repo_name}
                  </p>
                  <span className={cn("shrink-0 text-xs font-medium", repo.is_active ? "text-emerald-700" : "text-slate-500")}>
                    {repo.is_active ? "Active" : "Hidden"}
                  </span>
                </div>
                <a
                  href={`https://github.com/${repo.owner}/${repo.repo_name}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-0.5 block truncate text-xs text-slate-500 transition hover:text-slate-900"
                >
                  github.com/{repo.owner}/{repo.repo_name}
                </a>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <button
                  onClick={() => handleMove(index, -1)}
                  disabled={index === 0}
                  aria-label="Move repository up"
                  className={iconButton}
                >
                  <ArrowUp className="h-4 w-4 text-slate-500" aria-hidden />
                </button>
                <button
                  onClick={() => handleMove(index, 1)}
                  disabled={index === repos.length - 1}
                  aria-label="Move repository down"
                  className={iconButton}
                >
                  <ArrowDown className="h-4 w-4 text-slate-500" aria-hidden />
                </button>
                <button onClick={() => openEdit(repo)} className={cn(rowTextButton, "text-slate-600 hover:bg-slate-50 hover:text-slate-900")}>
                  Edit
                </button>
                <button onClick={() => handleDelete(repo.id)} className={cn(rowTextButton, "text-rose-600 hover:bg-rose-50")}>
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
          title={editingRepo ? "Edit highlighted repository" : "Add highlighted repository"}
          description="Use the owner and repository name exactly as they appear on GitHub."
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
                {saving ? "Saving..." : editingRepo ? "Save changes" : "Add highlight"}
              </button>
            </>
          }
        >
          <div className="space-y-6">
            <FormSection id="repo-details" title="Repository">
              <div className="space-y-4">
                <AdminField id="repo-owner" label="Owner" required error={errors.owner} hint="The GitHub user or organization, e.g. gigahidjrikaaa.">
                  {({ id, describedBy, invalid }) => (
                    <input
                      id={id}
                      type="text"
                      value={formData.owner}
                      onChange={(event) => {
                        setFormData((prev) => ({ ...prev, owner: event.target.value }));
                        clearError("owner");
                      }}
                      aria-describedby={describedBy}
                      aria-invalid={invalid}
                      disabled={saving}
                      className={cn(inputClass, invalid && invalidClass)}
                    />
                  )}
                </AdminField>

                <AdminField id="repo-name" label="Repository name" required error={errors.repo_name} hint="The repo name without the owner, e.g. portfolio.">
                  {({ id, describedBy, invalid }) => (
                    <input
                      id={id}
                      type="text"
                      value={formData.repo_name}
                      onChange={(event) => {
                        setFormData((prev) => ({ ...prev, repo_name: event.target.value }));
                        clearError("repo_name");
                      }}
                      aria-describedby={describedBy}
                      aria-invalid={invalid}
                      disabled={saving}
                      className={cn(inputClass, invalid && invalidClass)}
                    />
                  )}
                </AdminField>
              </div>
            </FormSection>

            <FormSection id="repo-visibility" title="Visibility">
              <div className="space-y-4">
                <AdminField id="repo-order" label="Display order" optional hint="Lower numbers appear first.">
                  {({ id, describedBy }) => (
                    <input
                      id={id}
                      type="number"
                      value={formData.display_order}
                      onChange={(event) =>
                        setFormData((prev) => ({ ...prev, display_order: Number(event.target.value) || 0 }))
                      }
                      aria-describedby={describedBy}
                      disabled={saving}
                      className={inputClass}
                    />
                  )}
                </AdminField>

                <ToggleRow
                  label="Show in highlighted section"
                  description="Turn off to keep the repository saved but hidden from your site."
                  checked={formData.is_active}
                  onChange={(checked) => setFormData((prev) => ({ ...prev, is_active: checked }))}
                  disabled={saving}
                />
              </div>
            </FormSection>
          </div>
        </AdminModal>
      )}
    </div>
  );
};

export default GitHubReposManagement;
