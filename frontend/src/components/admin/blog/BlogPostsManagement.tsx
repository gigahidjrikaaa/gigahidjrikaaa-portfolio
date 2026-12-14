"use client";

import { deleteConfirmation, useConfirm } from "@/components/admin/ConfirmProvider";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, Download, Search, RotateCw } from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { adminApi, BlogPostResponse, BlogPostWritePayload, ScrapeResult } from "@/services/api";
import { saveErrorDescription } from "@/lib/saveError";
import { cn } from "@/lib/utils";
import { selectClass } from "@/components/admin/form/styles";
import BlogPostEditorModal from "@/components/admin/blog/editor/BlogPostEditorModal";
import ImportPlatformModal from "@/components/admin/ImportPlatformModal";

const copy = {
  title: "Posts",
  subtitle: "Create, edit, and publish your articles.",
  add: "New post",
  searchPlaceholder: "Search by title, slug, or tag",
  emptyAll: "No blog posts yet. Create the first one to get started.",
  emptyFiltered: "No posts match this search or filter.",
  loadError: "Could not load posts. Check your connection and try again.",
  statusOptions: {
    all: "All statuses",
    draft: "Draft",
    comingSoon: "Coming soon",
    published: "Published",
  },
  quick: {
    publish: "Publish",
    unpublish: "Unpublish",
  },
};

const statusLabelMap: Record<string, string> = {
  draft: "Draft",
  coming_soon: "Coming soon",
  published: "Published",
};

const statusTextClass = (status: string) =>
  status === "published" ? "text-emerald-700" : "text-slate-500";

const formatDate = (value: string) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
};

const textActionClass =
  "text-sm font-medium text-slate-600 transition hover:text-slate-900 disabled:opacity-50";
const destructiveTextClass =
  "text-sm font-medium text-rose-600 transition hover:text-rose-700 disabled:opacity-50";

const BlogPostsManagement = () => {
  const [posts, setPosts] = useState<BlogPostResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [selected, setSelected] = useState<BlogPostResponse | null>(null);
  const [importedData, setImportedData] = useState<ScrapeResult["data"] | null>(null);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const { toast } = useToast();

  const fetchPosts = async () => {
    setLoadError(null);
    try {
      const data = await adminApi.getBlogPosts();
      setPosts(data);
    } catch (error) {
      console.error("Failed to fetch blog posts", error);
      setLoadError(copy.loadError);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchPosts();
  }, []);

  const categories = useMemo(() => {
    const values = posts
      .map((post) => post.category)
      .filter((value): value is string => Boolean(value && value.trim()))
      .map((value) => value.trim());
    return Array.from(new Set(values)).sort((a, b) => a.localeCompare(b));
  }, [posts]);

  const stats = useMemo(() => {
    const draft = posts.filter((post) => post.status === "draft").length;
    const comingSoon = posts.filter((post) => post.status === "coming_soon").length;
    const published = posts.filter((post) => post.status === "published").length;
    return { draft, comingSoon, published, total: posts.length };
  }, [posts]);

  const isFiltering = query.trim() !== "" || statusFilter !== "all" || categoryFilter !== "all";

  const filteredPosts = useMemo(() => {
    return posts.filter((post) => {
      const statusMatch = statusFilter === "all" || post.status === statusFilter;
      const categoryMatch =
        categoryFilter === "all" || (post.category || "").toLowerCase() === categoryFilter.toLowerCase();
      const searchTarget = `${post.title} ${post.slug} ${post.tags ?? ""}`.toLowerCase();
      const searchMatch = searchTarget.includes(query.toLowerCase());
      return statusMatch && categoryMatch && searchMatch;
    });
  }, [posts, statusFilter, categoryFilter, query]);

  const countLine = useMemo(() => {
    if (stats.total === 0) return "";
    const parts = [`${stats.published} published`];
    if (stats.draft > 0) parts.push(`${stats.draft} ${stats.draft === 1 ? "draft" : "drafts"}`);
    if (stats.comingSoon > 0) parts.push(`${stats.comingSoon} coming soon`);
    const base = isFiltering
      ? `${filteredPosts.length} of ${stats.total} ${stats.total === 1 ? "post" : "posts"} shown`
      : `${stats.total} ${stats.total === 1 ? "post" : "posts"}`;
    return `${base} · ${parts.join(", ")}`;
  }, [stats, isFiltering, filteredPosts.length]);

  const openNewPost = () => {
    setSelected(null);
    setImportedData(null);
    setIsModalOpen(true);
  };

  const toastForSave = (
    action: "created" | "updated",
    payload: BlogPostWritePayload,
  ) => {
    const title = payload.title || "Post";
    if (payload.status === "published") {
      if (payload.is_external) {
        toast({
          title: action === "created" ? "External article added" : "External article updated",
          description: `\u201c${title}\u201d is published; clicking the card will open the original ${payload.external_source ?? "article"}.`,
          variant: "success",
        });
      } else {
        toast({
          title: action === "created" ? "Published \u2713" : "Published \u2713",
          description: `\u201c${title}\u201d is now live on your blog.`,
          variant: "success",
        });
      }
    } else if (payload.status === "coming_soon") {
      // These posts are public today: listed and readable, only the counters are off.
      toast({
        title: action === "created" ? "Coming soon post published" : "Coming soon post updated",
        description: `\u201c${title}\u201d is live and readable. Views and likes are not counted for it.`,
        variant: "success",
      });
    } else {
      // draft
      toast({
        title: action === "created" ? "Draft saved" : "Draft updated",
        description: `\u201c${title}\u201d has been saved as a draft. Publish it when you\u2019re ready.`,
        variant: "success",
      });
    }
  };

  const handleSave = async (payload: BlogPostWritePayload) => {
    try {
      if (selected) {
        await adminApi.updateBlogPost(selected.id, payload);
        toastForSave("updated", payload);
      } else {
        await adminApi.createBlogPost(payload);
        toastForSave("created", payload);
      }
      setIsModalOpen(false);
      setSelected(null);
      setImportedData(null);
    } catch (error) {
      console.error("Failed to save blog post", error);
      // Say why it failed: a field problem, an expired session or a server fault.
      toast({
        title: "Unable to save post",
        description: saveErrorDescription(error, "The save did not reach the server. Nothing you typed was lost; try again."),
        variant: "error",
      });
      // Re-throw so the editor stays open and whatever was typed is not lost
      throw error;
    }
  };

  // The list is re-read when the editor closes: drafts autosave and metrics
  // change from inside it, so merging a single response would fall behind.
  const handleEditorClose = () => {
    setIsModalOpen(false);
    setSelected(null);
    setImportedData(null);
    void fetchPosts();
  };

  const confirmDialog = useConfirm();

  const handleDelete = async (id: number) => {
    if (!(await confirmDialog(deleteConfirmation("post")))) return;
    try {
      await adminApi.deleteBlogPost(id);
      setPosts((prev) => prev.filter((item) => item.id !== id));
      toast({
        title: "Post deleted",
        description: "The blog post has been removed.",
        variant: "success",
      });
    } catch (error) {
      console.error("Failed to delete blog post", error);
      toast({
        title: "Unable to delete post",
        description: "Please try again in a moment.",
        variant: "error",
      });
    }
  };

  const handleStatusChange = async (post: BlogPostResponse, status: "draft" | "published") => {
    try {
      const updated = await adminApi.updateBlogPost(post.id, { status });
      setPosts((prev) => prev.map((item) => (item.id === post.id ? updated : item)));
      toast({
        title: status === "published" ? "Post published" : "Post moved to draft",
        description: status === "published" ? "Your post is now live." : "Post is saved as a draft.",
        variant: "success",
      });
    } catch (error) {
      console.error("Failed to update status", error);
      toast({
        title: "Unable to update status",
        description: "Please try again in a moment.",
        variant: "error",
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold text-slate-900">{copy.title}</h2>
          <p className="mt-2 text-sm text-slate-500">{copy.subtitle}</p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            className="rounded-lg bg-white"
            onClick={() => setIsImportModalOpen(true)}
          >
            <Download className="mr-2 h-4 w-4" aria-hidden />
            Import
          </Button>
          <Button
            className="rounded-lg bg-slate-900 text-white hover:bg-slate-800"
            onClick={openNewPost}
          >
            <Plus className="mr-2 h-4 w-4" aria-hidden />
            {copy.add}
          </Button>
        </div>
      </div>

      {/* Toolbar: search, status, category, count */}
      <div className="rounded-2xl border border-slate-200 bg-white p-3">
        <div className="flex flex-col gap-2 md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden
            />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={copy.searchPlaceholder}
              aria-label="Search posts"
              className="pl-9"
            />
          </div>
          <select
            className={cn(selectClass, "md:w-40")}
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            aria-label="Filter by status"
          >
            <option value="all">{copy.statusOptions.all}</option>
            <option value="draft">{copy.statusOptions.draft}</option>
            <option value="coming_soon">{copy.statusOptions.comingSoon}</option>
            <option value="published">{copy.statusOptions.published}</option>
          </select>
          <select
            className={cn(selectClass, "md:w-44")}
            value={categoryFilter}
            onChange={(event) => setCategoryFilter(event.target.value)}
            aria-label="Filter by category"
          >
            <option value="all">All categories</option>
            {categories.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>
        </div>
        {countLine ? <p className="mt-2 px-1 text-xs text-slate-500">{countLine}</p> : null}
      </div>

      {/* List */}
      <div className="rounded-2xl border border-slate-200 bg-white">
        {loading ? (
          <div className="divide-y divide-slate-100" aria-hidden>
            {Array.from({ length: 5 }).map((_, index) => (
              <div key={index} className="flex items-center justify-between gap-4 p-4">
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="h-4 w-1/3 animate-pulse rounded bg-slate-100" />
                  <div className="h-3 w-1/2 animate-pulse rounded bg-slate-100" />
                </div>
                <div className="h-4 w-28 shrink-0 animate-pulse rounded bg-slate-100" />
              </div>
            ))}
            <span className="sr-only">Loading posts...</span>
          </div>
        ) : loadError ? (
          <div className="flex flex-wrap items-center justify-between gap-3 p-4">
            <p className="text-sm text-rose-700" role="alert">{loadError}</p>
            <button type="button" className={textActionClass} onClick={() => void fetchPosts()}>
              <RotateCw className="mr-1.5 inline h-3.5 w-3.5" aria-hidden />
              Retry
            </button>
          </div>
        ) : filteredPosts.length === 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-3 p-4">
            <p className="text-sm text-slate-500">
              {stats.total === 0 ? copy.emptyAll : copy.emptyFiltered}
            </p>
            <Button
              className="rounded-lg bg-slate-900 text-white hover:bg-slate-800"
              onClick={openNewPost}
            >
              <Plus className="mr-2 h-4 w-4" aria-hidden />
              {copy.add}
            </Button>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {filteredPosts.map((post) => (
              <li
                key={post.id}
                className="flex flex-col gap-3 p-4 md:flex-row md:items-center md:justify-between md:gap-6"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                    <h3 className="text-sm font-semibold text-slate-900">{post.title}</h3>
                    <span className={cn("text-xs font-medium", statusTextClass(post.status))}>
                      {statusLabelMap[post.status] ?? post.status}
                    </span>
                    {post.is_featured ? (
                      <span className="text-xs font-medium text-amber-700">Featured</span>
                    ) : null}
                  </div>
                  <p className="mt-1 truncate text-xs text-slate-500">
                    /{post.slug}
                    {post.category ? ` · ${post.category}` : ""}
                    {post.reading_time_minutes != null
                      ? ` · ${post.reading_time_minutes} min read`
                      : ""}
                    {post.updated_at ? ` · Updated ${formatDate(post.updated_at)}` : ""}
                  </p>
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 md:justify-end">
                  {post.status === "published" ? (
                    <Link
                      href={`/blog/${post.slug}`}
                      className={textActionClass}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      View
                    </Link>
                  ) : null}
                  <button
                    type="button"
                    className={textActionClass}
                    onClick={() => {
                      setSelected(post);
                      setIsModalOpen(true);
                    }}
                  >
                    Edit
                  </button>
                  {post.status !== "published" ? (
                    <button
                      type="button"
                      className={textActionClass}
                      onClick={() => handleStatusChange(post, "published")}
                    >
                      {copy.quick.publish}
                    </button>
                  ) : (
                    <button
                      type="button"
                      className={textActionClass}
                      onClick={() => handleStatusChange(post, "draft")}
                    >
                      {copy.quick.unpublish}
                    </button>
                  )}
                  <button
                    type="button"
                    className={destructiveTextClass}
                    onClick={() => handleDelete(post.id)}
                  >
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {isImportModalOpen && (
        <ImportPlatformModal
          onImport={(_platform, data) => {
            setSelected(null);
            setImportedData(data);
            setIsImportModalOpen(false);
            setIsModalOpen(true);
          }}
          onClose={() => setIsImportModalOpen(false)}
        />
      )}

      {isModalOpen ? (
        <BlogPostEditorModal
          post={selected}
          importedData={importedData}
          onSave={handleSave}
          onClose={handleEditorClose}
        />
      ) : null}
    </div>
  );
};

export default BlogPostsManagement;
