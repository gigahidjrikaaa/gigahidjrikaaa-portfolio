"use client";

import { deleteConfirmation, useConfirm } from "@/components/admin/ConfirmProvider";

import { useEffect, useState } from "react";
import { adminApi, PressMentionResponse } from "@/services/api";
import AdminModal from "@/components/admin/AdminModal";
import AdminField from "@/components/admin/form/AdminField";
import FormSection from "@/components/admin/form/FormSection";
import ToggleRow from "@/components/admin/form/ToggleRow";
import { inputClass, textareaClass, invalidClass } from "@/components/admin/form/styles";
import { useToast } from "@/components/ui/toast";
import { saveErrorDescription } from "@/lib/saveError";
import { cn } from "@/lib/utils";
import {
  AlertCircle,
  CheckCircle2,
  Link,
  Loader2,
  Newspaper,
  Plus,
  PlusCircle,
  Search,
  Sparkles,
  Star,
  X,
} from "lucide-react";

// ─── constants ────────────────────────────────────────────────────────────────

const EMPTY_FORM = {
  title: "",
  publication: "",
  publication_url: "",
  publication_date: "",
  excerpt: "",
  image_url: "",
  is_featured: false,
  display_order: 0,
  social_username: "",
};

/** Jump menu for the long edit form. Ids match the FormSection ids. */
const FORM_SECTIONS = [
  { id: "pm-article", label: "Article" },
  { id: "pm-publication", label: "Publication" },
  { id: "pm-image", label: "Image" },
  { id: "pm-visibility", label: "Visibility" },
];

/** Where each form value lives in the DOM, so validation can scroll to it. */
const FIELD_IDS: Record<string, string> = {
  title: "pm-title",
  publication: "pm-pub",
};

const FIELD_LABELS: Record<string, string> = {
  title: "Title",
  publication: "Publication",
};

const rowTextButton =
  "rounded-md px-2 py-1 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/20";
const iconButton =
  "flex h-8 w-8 items-center justify-center rounded-md transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/20";

// ─── helpers ──────────────────────────────────────────────────────────────────

function getDomain(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

function formatDate(dateStr: string) {
  try {
    return new Date(dateStr).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return dateStr;
  }
}

// ─── social-platform helpers ──────────────────────────────────────────────────

type SocialPlatform = "twitter" | "instagram" | "facebook" | "linkedin";

const SOCIAL_DETECT: [SocialPlatform, RegExp][] = [
  ["twitter",   /(?:twitter\.com|x\.com)\/\w+\/status\/\d+/i],
  ["instagram", /instagram\.com\/(?:p|reel|tv)\/[A-Za-z0-9_-]+/i],
  ["facebook",  /(?:facebook\.com|fb\.com|fb\.watch)/i],
  ["linkedin",  /linkedin\.com\/(?:posts?|feed\/update|pulse|in\/|company\/)/i],
];

const SOCIAL_META: Record<SocialPlatform, { name: string; ring: string; bg: string; text: string; border: string }> = {
  twitter:   { name: "X (Twitter)", ring: "ring-slate-300",  bg: "bg-slate-50",  text: "text-slate-700",  border: "border-slate-200" },
  instagram: { name: "Instagram",   ring: "ring-pink-300",   bg: "bg-pink-50",   text: "text-pink-700",   border: "border-pink-200" },
  facebook:  { name: "Facebook",    ring: "ring-blue-300",   bg: "bg-blue-50",   text: "text-blue-700",   border: "border-blue-200" },
  linkedin:  { name: "LinkedIn",    ring: "ring-sky-300",    bg: "bg-sky-50",    text: "text-sky-700",    border: "border-sky-200" },
};

/** Platforms whose HTML is blocked by a login wall — handled via inline form */
const SOCIAL_BLOCKED: SocialPlatform[] = ["instagram", "facebook", "linkedin"];

function detectPlatform(url: string): SocialPlatform | null {
  for (const [p, re] of SOCIAL_DETECT) {
    if (re.test(url)) return p;
  }
  return null;
}

/** Best-effort extraction of a social username from a URL. */
function extractSocialUsername(url: string, platform: SocialPlatform): string {
  try {
    const parts = new URL(url).pathname.split("/").filter(Boolean);
    if (platform === "twitter" && parts[0]) return `@${parts[0]}`;
    if (platform === "linkedin" && parts.length >= 2) return parts[1];
    if (platform === "facebook" && parts[0] && !["pages", "groups"].includes(parts[0])) return parts[0];
  } catch { /* ignore */ }
  return "";
}

// ─── quick-add bar ────────────────────────────────────────────────────────────

interface QuickAddBarProps {
  onSaved: (mention: PressMentionResponse) => void;
  nextOrder: number;
}

function QuickAddBar({ onSaved, nextOrder }: QuickAddBarProps) {
  const { toast } = useToast();
  const [url, setUrl] = useState("");
  const [status, setStatus] = useState<"idle" | "scraping" | "saving" | "done" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedTitle, setSavedTitle] = useState<string | null>(null);

  // Social-specific state
  const [detectedPlatform, setDetectedPlatform] = useState<SocialPlatform | null>(null);
  const [socialTitle, setSocialTitle] = useState("");
  const [socialDate, setSocialDate] = useState("");
  const [socialUsername, setSocialUsername] = useState("");

  const isLoading = status === "scraping" || status === "saving";
  const isBlocked = detectedPlatform !== null && SOCIAL_BLOCKED.includes(detectedPlatform);

  const reset = () => {
    setErrorMsg(null);
    setSavedTitle(null);
    if (status !== "idle") setStatus("idle");
  };

  const handleUrlChange = (value: string) => {
    setUrl(value);
    reset();
    const platform = detectPlatform(value.trim());
    setDetectedPlatform(platform);
    // Reset social form fields when URL changes
    setSocialTitle("");
    setSocialDate("");
    setSocialUsername(platform ? extractSocialUsername(value.trim(), platform) : "");
  };

  const handleAdd = async () => {
    const trimmed = url.trim();
    if (!trimmed) { setErrorMsg("Paste a URL first."); return; }
    if (!/^https?:\/\//i.test(trimmed)) { setErrorMsg("URL must start with https://"); return; }

    setErrorMsg(null);
    setSavedTitle(null);

    try {
      if (isBlocked && detectedPlatform) {
        // ── Blocked social platform (Instagram / Facebook / LinkedIn) ──
        // Skip scraping; user fills in the caption in the inline mini-form.
        if (!socialTitle.trim()) { setErrorMsg("Please enter a caption or title for this post."); return; }

        const meta = SOCIAL_META[detectedPlatform];
        setStatus("saving");

        const created = await adminApi.createPressMention({
          title:            socialTitle.trim(),
          publication:      meta.name,
          publication_url:  trimmed,
          publication_date: socialDate.trim() || "",
          excerpt:          "",
          image_url:        "",
          is_featured:      false,
          display_order:    nextOrder,
          social_username:  socialUsername.trim(),
        });

        setSavedTitle(created.title);
        setStatus("done");
        setUrl("");
        setDetectedPlatform(null);
        setSocialTitle("");
        setSocialDate("");
        setSocialUsername("");
        onSaved(created);
        toast({ variant: "success", title: "Social post added" });
        setTimeout(() => setStatus("idle"), 4000);

      } else {
        // ── Normal scrape (all non-blocked URLs, including Twitter/X) ──
        setStatus("scraping");
        const result = await adminApi.scrapeUrl(trimmed, "press_mention");
        const d = result.data as Record<string, string | boolean | null>;

        setStatus("saving");

        const created = await adminApi.createPressMention({
          title:            (d.title           as string) || getDomain(trimmed),
          publication:      (d.publication     as string) || getDomain(trimmed),
          publication_url:  (d.publication_url as string) || trimmed,
          publication_date: (d.publication_date as string) || "",
          excerpt:          (d.excerpt         as string) || "",
          image_url:        (d.image_url       as string) || "",
          is_featured:      false,
          display_order:    nextOrder,
          social_username:  (d._social_username as string) || "",
        });

        setSavedTitle(created.title);
        setStatus("done");
        setUrl("");
        setDetectedPlatform(null);
        onSaved(created);
        toast({ variant: "success", title: "Press mention added" });
        setTimeout(() => setStatus("idle"), 4000);
      }
    } catch (err: unknown) {
      setStatus("error");
      setErrorMsg(err instanceof Error ? err.message : "Failed. Check the URL and try again.");
    }
  };

  const platformMeta = detectedPlatform ? SOCIAL_META[detectedPlatform] : null;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex items-center gap-2 border-b border-slate-100 px-5 py-3">
        <Sparkles className="h-4 w-4 text-slate-400" aria-hidden />
        <span className="text-sm font-semibold text-slate-700">Quick add from URL</span>
        <span className="ml-auto hidden text-xs text-slate-400 sm:block">
          Paste a link and the details are filled in for you
        </span>
      </div>

      <div className="flex items-center gap-3 px-5 py-4">
        <div className="relative flex-1">
          <Link className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
          <input
            type="url"
            value={url}
            onChange={(e) => handleUrlChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") { e.preventDefault(); if (!isBlocked) handleAdd(); }
              if (e.key === "Escape") { setUrl(""); handleUrlChange(""); }
            }}
            placeholder="https://kompas.id/artikel/... or any news, media or social URL"
            disabled={isLoading}
            aria-label="Article URL"
            className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm text-slate-900 shadow-xs outline-none transition placeholder:text-slate-400 focus:border-slate-900 focus:bg-white focus:ring-2 focus:ring-slate-900/10 disabled:cursor-not-allowed disabled:opacity-60"
          />
        </div>
        {!isBlocked && (
          <button
            type="button"
            onClick={handleAdd}
            disabled={isLoading || !url.trim()}
            className="inline-flex h-10 shrink-0 items-center gap-2 rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {isLoading ? (
              <><Loader2 className="h-4 w-4 animate-spin" aria-hidden />{status === "scraping" ? "Reading..." : "Saving..."}</>
            ) : (
              <><PlusCircle className="h-4 w-4" aria-hidden />Add</>
            )}
          </button>
        )}
      </div>

      {/* ── Social-platform detected banner + mini form ── */}
      {detectedPlatform && platformMeta && (
        <div className="px-5 pb-4">
          <div className={`rounded-lg border ${platformMeta.border} ${platformMeta.bg} p-4`}>
            <div className={`mb-3 flex items-center gap-2 text-xs font-semibold ${platformMeta.text}`}>
              <span className={`inline-flex items-center rounded-full ring-1 ${platformMeta.ring} px-2.5 py-0.5 font-bold`}>
                {platformMeta.name}
              </span>
              {isBlocked ? (
                <span className="text-slate-500">
                  This platform blocks scrapers. Enter the post details manually.
                </span>
              ) : (
                <span className="text-slate-500">
                  The tweet is fetched automatically.
                </span>
              )}
            </div>

            {isBlocked && (
              <div className="flex flex-col gap-2">
                <input
                  type="text"
                  value={socialTitle}
                  onChange={(e) => setSocialTitle(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); handleAdd(); } }}
                  placeholder="Caption or headline for this post (required)"
                  disabled={isLoading}
                  aria-label="Post caption or title"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 disabled:opacity-60"
                />
                <input
                  type="text"
                  value={socialUsername}
                  onChange={(e) => setSocialUsername(e.target.value)}
                  placeholder="@username (optional)"
                  disabled={isLoading}
                  aria-label="Social username"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 disabled:opacity-60"
                />
                <div className="flex items-center gap-2">
                  <input
                    type="date"
                    value={socialDate}
                    onChange={(e) => setSocialDate(e.target.value)}
                    disabled={isLoading}
                    aria-label="Post date"
                    className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none transition focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 disabled:opacity-60"
                  />
                  <span className="text-xs text-slate-400">Date, optional</span>
                  <button
                    type="button"
                    onClick={handleAdd}
                    disabled={isLoading || !socialTitle.trim()}
                    className="ml-auto inline-flex h-9 shrink-0 items-center gap-2 rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {isLoading ? (
                      <><Loader2 className="h-4 w-4 animate-spin" aria-hidden />Saving...</>
                    ) : (
                      <><PlusCircle className="h-4 w-4" aria-hidden />Add post</>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {(errorMsg || (status === "done" && savedTitle)) && (
        <div className="px-5 pb-4">
          {errorMsg && (
            <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden />
              <span className="flex-1">{errorMsg}</span>
              <button onClick={() => { setStatus("idle"); setErrorMsg(null); }} aria-label="Dismiss error" className="rounded p-0.5 text-rose-400 transition hover:text-rose-700">
                <X className="h-3.5 w-3.5" aria-hidden />
              </button>
            </div>
          )}
          {status === "done" && savedTitle && (
            <div className="mt-2 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden />
              <span>Added &ldquo;{savedTitle}&rdquo;. It is now live on your portfolio.</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─── main ─────────────────────────────────────────────────────────────────────

function RowsSkeleton() {
  return (
    <div aria-hidden className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
      {[0, 1, 2, 3, 4].map((row) => (
        <div key={row} className="flex items-center gap-4 px-5 py-4">
          <div className="h-12 w-12 shrink-0 animate-pulse rounded-lg bg-slate-200" />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="h-4 w-2/5 animate-pulse rounded bg-slate-200" />
            <div className="h-3 w-1/4 animate-pulse rounded bg-slate-100" />
          </div>
          <div className="h-4 w-20 animate-pulse rounded bg-slate-100" />
        </div>
      ))}
    </div>
  );
}

const PressMentionsManagement = () => {
  const { toast } = useToast();
  const confirmDialog = useConfirm();
  const [mentions, setMentions] = useState<PressMentionResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [editingMention, setEditingMention] = useState<PressMentionResponse | null>(null);
  // The same form, empty, for a mention typed in by hand.
  const [creating, setCreating] = useState(false);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [snapshot, setSnapshot] = useState(JSON.stringify(EMPTY_FORM));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [search, setSearch] = useState("");

  const dirty = (editingMention !== null || creating) && JSON.stringify(formData) !== snapshot;

  const clearError = (key: string) =>
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });

  const fetchMentions = async () => {
    setLoadError("");
    try {
      setLoading(true);
      const data = await adminApi.getPressMentions();
      setMentions(data);
    } catch {
      setLoadError("Could not load press mentions. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchMentions(); }, []);

  const openEdit = (mention: PressMentionResponse) => {
    const next = {
      title: mention.title,
      publication: mention.publication || "",
      publication_url: mention.publication_url || "",
      publication_date: mention.publication_date || "",
      excerpt: mention.excerpt || "",
      image_url: mention.image_url || "",
      is_featured: mention.is_featured,
      display_order: mention.display_order,
      social_username: mention.social_username || "",
    };
    setEditingMention(mention);
    setFormData(next);
    setSnapshot(JSON.stringify(next));
    setErrors({});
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
    setEditingMention(null);
    setCreating(false);
  };

  const openCreate = () => {
    const next = { ...EMPTY_FORM, display_order: mentions.length };
    setEditingMention(null);
    setCreating(true);
    setFormData(next);
    setSnapshot(JSON.stringify(next));
    setErrors({});
  };

  const handleDelete = async (id: number) => {
    if (!(await confirmDialog(deleteConfirmation("press mention")))) return;
    try {
      await adminApi.deletePressMention(id);
      setMentions((prev) => prev.filter((m) => m.id !== id));
      toast({ variant: "success", title: "Press mention deleted" });
    } catch (error) {
      toast({
        variant: "error",
        title: "Could not delete the press mention",
        description: saveErrorDescription(error, "Try again in a moment."),
      });
    }
  };

  const handleToggleFeatured = async (mention: PressMentionResponse) => {
    try {
      const updated = await adminApi.updatePressMention(mention.id, {
        ...mention,
        is_featured: !mention.is_featured,
      });
      setMentions((prev) => prev.map((m) => (m.id === mention.id ? updated : m)));
    } catch (error) {
      toast({
        variant: "error",
        title: "Could not update the press mention",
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
    if (!formData.title.trim()) nextErrors.title = "Add the article or post title.";
    if (!formData.publication.trim()) nextErrors.publication = "Add where it was published.";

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
      if (editingMention) {
        const updated = await adminApi.updatePressMention(editingMention.id, formData);
        setMentions((prev) => prev.map((m) => (m.id === editingMention.id ? updated : m)));
        toast({ variant: "success", title: "Press mention updated" });
      } else {
        const created = await adminApi.createPressMention(formData);
        setMentions((prev) => [...prev, created]);
        toast({ variant: "success", title: "Press mention added" });
      }
      setEditingMention(null);
      setCreating(false);
    } catch (error) {
      toast({
        variant: "error",
        title: "Could not save the press mention",
        description: saveErrorDescription(error),
      });
    } finally {
      setSaving(false);
    }
  };

  const normalizedSearch = search.trim().toLowerCase();
  const visibleMentions = normalizedSearch
    ? mentions.filter((m) =>
        [m.title, m.publication, m.social_username, m.excerpt]
          .filter(Boolean)
          .some((value) => String(value).toLowerCase().includes(normalizedSearch))
      )
    : mentions;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-semibold text-slate-900">Press and media mentions</h2>
          <p className="mt-1 text-sm text-slate-500">
            Articles and social posts that featured your work. Paste a link below to add one.
          </p>
        </div>
      </div>

      <QuickAddBar
        onSaved={(mention) => setMentions((prev) => [mention, ...prev])}
        nextOrder={mentions.length}
      />

      <div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
        >
          <Plus className="h-4 w-4" aria-hidden />
          Add mention by hand
        </button>
      </div>

      {/* Search */}
      {mentions.length > 6 && (
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
          <input
            id="pm-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by title, publication or username"
            aria-label="Search press mentions"
            className={cn(inputClass, "pl-9")}
          />
        </div>
      )}

      {/* Load error */}
      {loadError && (
        <div className="flex items-center justify-between gap-4 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4">
          <p className="text-sm text-rose-700">{loadError}</p>
          <button
            onClick={fetchMentions}
            className="shrink-0 rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-sm font-medium text-rose-700 transition hover:bg-rose-100"
          >
            Retry
          </button>
        </div>
      )}

      {/* Loading skeleton */}
      {loading && !loadError && <RowsSkeleton />}

      {/* Empty state */}
      {!loading && !loadError && mentions.length === 0 && (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-4">
          <p className="text-sm text-slate-500">
            No press mentions yet. Paste a news or social URL above, or add one by hand.
          </p>
        </div>
      )}

      {/* Rows */}
      {!loading && !loadError && mentions.length > 0 && (
        visibleMentions.length > 0 ? (
          <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
            {visibleMentions.map((mention) => {
              const domain = mention.publication_url ? getDomain(mention.publication_url) : null;
              const faviconUrl = domain ? `https://www.google.com/s2/favicons?sz=32&domain_url=https://${domain}` : null;
              return (
                <div key={mention.id} className="flex items-center gap-4 px-4 py-3 sm:px-5">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-slate-100">
                    {mention.image_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={mention.image_url} alt="" className="h-full w-full object-cover"
                        onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }} />
                    ) : faviconUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={faviconUrl} alt="" className="h-5 w-5 object-contain"
                        onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }} />
                    ) : (
                      <Newspaper className="h-5 w-5 text-slate-400" aria-hidden />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-sm font-semibold text-slate-900">{mention.title}</p>
                      {mention.is_featured && (
                        <span className="shrink-0 text-xs font-medium text-emerald-700">Featured</span>
                      )}
                    </div>
                    <p className="truncate text-xs text-slate-500">
                      {mention.publication || domain || "Unknown publication"}
                      {mention.publication_date ? ` · ${formatDate(mention.publication_date)}` : ""}
                      {mention.social_username ? ` · ${mention.social_username}` : ""}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      onClick={() => handleToggleFeatured(mention)}
                      aria-label={mention.is_featured ? "Remove from featured" : "Mark as featured"}
                      title={mention.is_featured ? "Remove from featured" : "Mark as featured"}
                      className={iconButton}
                    >
                      <Star
                        className={cn("h-4 w-4", mention.is_featured ? "fill-amber-400 text-amber-400" : "text-slate-400")}
                        aria-hidden
                      />
                    </button>
                    <button onClick={() => openEdit(mention)} className={cn(rowTextButton, "text-slate-600 hover:bg-slate-50 hover:text-slate-900")}>
                      Edit
                    </button>
                    <button onClick={() => handleDelete(mention.id)} className={cn(rowTextButton, "text-rose-600 hover:bg-rose-50")}>
                      Delete
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-4">
            <p className="text-sm text-slate-500">No press mentions match your search.</p>
          </div>
        )
      )}

      {/* Add and edit modal */}
      {(editingMention || creating) && (
        <AdminModal
          title={creating ? "Add press mention" : "Edit press mention"}
          description={creating ? "Type the details of the article or post yourself." : "Adjust any details that were extracted from the link."}
          onClose={handleCancel}
          size="lg"
          sections={FORM_SECTIONS}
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
                {saving ? "Saving..." : "Save changes"}
              </button>
            </>
          }
        >
          <div className="space-y-6">
            <FormSection id="pm-article" title="Article">
              <div className="space-y-4">
                <AdminField id="pm-title" label="Title" required error={errors.title}>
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

                <AdminField id="pm-excerpt" label="Excerpt" optional hint="A short quote or summary shown with the mention.">
                  {({ id, describedBy }) => (
                    <textarea
                      id={id}
                      value={formData.excerpt}
                      onChange={(e) => setFormData((f) => ({ ...f, excerpt: e.target.value }))}
                      rows={3}
                      aria-describedby={describedBy}
                      disabled={saving}
                      className={textareaClass}
                    />
                  )}
                </AdminField>
              </div>
            </FormSection>

            <FormSection id="pm-publication" title="Publication">
              <div className="grid gap-4 md:grid-cols-2">
                <AdminField id="pm-pub" label="Publication" required error={errors.publication} hint="Who published it, e.g. TechCrunch or Kompas.id." className="md:col-span-2">
                  {({ id, describedBy, invalid }) => (
                    <input
                      id={id}
                      type="text"
                      value={formData.publication}
                      onChange={(e) => {
                        setFormData((f) => ({ ...f, publication: e.target.value }));
                        clearError("publication");
                      }}
                      aria-describedby={describedBy}
                      aria-invalid={invalid}
                      disabled={saving}
                      className={cn(inputClass, invalid && invalidClass)}
                    />
                  )}
                </AdminField>

                <AdminField id="pm-url" label="Article URL" optional hint="Link to the original article or post.">
                  {({ id, describedBy }) => (
                    <input
                      id={id}
                      type="url"
                      value={formData.publication_url}
                      onChange={(e) => setFormData((f) => ({ ...f, publication_url: e.target.value }))}
                      aria-describedby={describedBy}
                      disabled={saving}
                      className={inputClass}
                    />
                  )}
                </AdminField>

                <AdminField id="pm-date" label="Publication date" optional hint="Shown next to the mention on your site.">
                  {({ id, describedBy }) => (
                    <input
                      id={id}
                      type="date"
                      value={formData.publication_date}
                      onChange={(e) => setFormData((f) => ({ ...f, publication_date: e.target.value }))}
                      aria-describedby={describedBy}
                      disabled={saving}
                      className={inputClass}
                    />
                  )}
                </AdminField>

                <AdminField id="pm-username" label="Social username" optional hint="Shown for social media posts, e.g. @username." className="md:col-span-2">
                  {({ id, describedBy }) => (
                    <input
                      id={id}
                      type="text"
                      value={formData.social_username || ""}
                      onChange={(e) => setFormData((f) => ({ ...f, social_username: e.target.value }))}
                      aria-describedby={describedBy}
                      disabled={saving}
                      className={inputClass}
                    />
                  )}
                </AdminField>
              </div>
            </FormSection>

            <FormSection id="pm-image" title="Image">
              <div className="space-y-4">
                <AdminField id="pm-img" label="Cover image URL" optional hint="Shown as the card image for this mention.">
                  {({ id, describedBy }) => (
                    <input
                      id={id}
                      type="url"
                      value={formData.image_url}
                      onChange={(e) => setFormData((f) => ({ ...f, image_url: e.target.value }))}
                      aria-describedby={describedBy}
                      disabled={saving}
                      className={inputClass}
                    />
                  )}
                </AdminField>
                {formData.image_url && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={formData.image_url} alt="Cover image preview"
                    className="h-40 w-full max-w-sm rounded-lg border border-slate-200 object-cover"
                    onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }} />
                )}
              </div>
            </FormSection>

            <FormSection id="pm-visibility" title="Visibility">
              <ToggleRow
                label="Featured"
                description="Highlights this mention on your press page."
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

export default PressMentionsManagement;
