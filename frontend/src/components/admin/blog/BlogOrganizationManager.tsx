"use client";

import { useEffect, useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { adminApi, BlogPostResponse } from "@/services/api";
import { saveErrorDescription } from "@/lib/saveError";
import { useConfirm } from "@/components/admin/ConfirmProvider";
import { cn } from "@/lib/utils";
import { inputClass } from "@/components/admin/form/styles";
import { Search } from "lucide-react";

const copy = {
  title: "Organization",
  subtitle: "Manage categories and tags across your blog posts.",
  categoryHelp: "Categories group posts into higher-level themes.",
  tagHelp: "Tags add granular topics for filtering and discovery.",
  rename: "Rename",
  save: "Save",
  cancel: "Cancel",
  delete: "Delete",
  searchPlaceholder: "Search...",
  emptyCategories: "No categories yet. Add one when editing a post.",
  emptyTags: "No tags yet. Add tags in any post editor.",
  updateSuccess: "Organization updated",
  updateDescription: "Posts have been updated with your new taxonomy.",
  updateError: "Unable to update taxonomy",
  categoryDeletedTitle: "Category deleted",
  tagDeletedTitle: "Tag deleted",
  deletedDescription: "The posts themselves are kept.",
};

const normalize = (value: string) => value.trim().toLowerCase();

const textActionClass =
  "text-sm font-medium text-slate-600 transition hover:text-slate-900 disabled:opacity-50";
const destructiveTextClass =
  "text-sm font-medium text-rose-600 transition hover:text-rose-700 disabled:opacity-50";

interface TaxonomyRowProps {
  name: string;
  count: number;
  isEditing: boolean;
  editValue: string;
  onEditValueChange: (value: string) => void;
  onStartEdit: () => void;
  onCancelEdit: () => void;
  onSaveEdit: () => void;
  onDelete: () => void;
}

const TaxonomyRow = ({
  name,
  count,
  isEditing,
  editValue,
  onEditValueChange,
  onStartEdit,
  onCancelEdit,
  onSaveEdit,
  onDelete,
}: TaxonomyRowProps) => (
  <li className="flex flex-col gap-3 py-3 md:flex-row md:items-center md:justify-between md:gap-6">
    <div className="min-w-0">
      <p className="truncate text-sm font-medium text-slate-900">{name}</p>
      <p className="text-xs text-slate-500">
        {count} {count === 1 ? "post" : "posts"}
      </p>
    </div>
    {isEditing ? (
      <form
        className="flex w-full flex-wrap items-center gap-2 md:w-auto"
        onSubmit={(event) => {
          event.preventDefault();
          onSaveEdit();
        }}
      >
        <input
          type="text"
          value={editValue}
          autoFocus
          onChange={(event) => onEditValueChange(event.target.value)}
          aria-label={`Rename ${name}`}
          className={cn(inputClass, "h-9 min-w-0 flex-1 md:w-56")}
        />
        <button
          type="submit"
          className="h-9 rounded-lg bg-slate-900 px-3 text-sm font-semibold text-white transition hover:bg-slate-800"
        >
          {copy.save}
        </button>
        <button type="button" className={textActionClass} onClick={onCancelEdit}>
          {copy.cancel}
        </button>
      </form>
    ) : (
      <div className="flex shrink-0 items-center gap-4 md:justify-end">
        <button type="button" className={textActionClass} onClick={onStartEdit}>
          {copy.rename}
        </button>
        <button type="button" className={destructiveTextClass} onClick={onDelete}>
          {copy.delete}
        </button>
      </div>
    )}
  </li>
);

const SkeletonRows = ({ rows }: { rows: number }) => (
  <div className="divide-y divide-slate-100" aria-hidden>
    {Array.from({ length: rows }).map((_, index) => (
      <div key={index} className="flex items-center justify-between gap-4 py-4">
        <div className="min-w-0 flex-1 space-y-2">
          <div className="h-4 w-1/4 animate-pulse rounded bg-slate-100" />
          <div className="h-3 w-1/6 animate-pulse rounded bg-slate-100" />
        </div>
        <div className="h-4 w-24 shrink-0 animate-pulse rounded bg-slate-100" />
      </div>
    ))}
    <span className="sr-only">Loading...</span>
  </div>
);

const BlogOrganizationManager = () => {
  const [posts, setPosts] = useState<BlogPostResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [categoryValue, setCategoryValue] = useState("");
  const [tagValue, setTagValue] = useState("");
  const [categoryQuery, setCategoryQuery] = useState("");
  const [tagQuery, setTagQuery] = useState("");
  const { toast } = useToast();
  const confirmDialog = useConfirm();

  useEffect(() => {
    adminApi
      .getBlogPosts()
      .then(setPosts)
      .catch((error) => {
        console.error("Failed to fetch blog posts", error);
        setLoadError("Could not load posts. Check your connection and try again.");
      })
      .finally(() => setLoading(false));
  }, []);

  const categories = useMemo(() => {
    const map = new Map<string, number>();
    posts.forEach((post) => {
      if (!post.category) return;
      const key = post.category.trim();
      if (!key) return;
      map.set(key, (map.get(key) ?? 0) + 1);
    });
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [posts]);

  const tags = useMemo(() => {
    const map = new Map<string, number>();
    posts.forEach((post) => {
      const raw = post.tags || "";
      raw
        .split(",")
        .map((tag) => tag.trim())
        .filter(Boolean)
        .forEach((tag) => {
          map.set(tag, (map.get(tag) ?? 0) + 1);
        });
    });
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [posts]);

  const filteredCategories = useMemo(() => {
    const q = normalize(categoryQuery);
    if (!q) return categories;
    return categories.filter(([category]) => normalize(category).includes(q));
  }, [categories, categoryQuery]);

  const filteredTags = useMemo(() => {
    const q = normalize(tagQuery);
    if (!q) return tags;
    return tags.filter(([tag]) => normalize(tag).includes(q));
  }, [tags, tagQuery]);

  const closeCategoryEdit = () => {
    setActiveCategory(null);
    setCategoryValue("");
  };

  const closeTagEdit = () => {
    setActiveTag(null);
    setTagValue("");
  };

  const handleCategoryRename = async () => {
    if (!activeCategory) return;
    const newValue = categoryValue.trim();
    if (!newValue) return;

    try {
      const updatedPosts: BlogPostResponse[] = [];
      for (const post of posts) {
        if ((post.category || "").trim().toLowerCase() !== normalize(activeCategory)) {
          updatedPosts.push(post);
          continue;
        }
        const updated = await adminApi.updateBlogPost(post.id, { category: newValue });
        updatedPosts.push(updated);
      }
      setPosts(updatedPosts);
      toast({
        title: copy.updateSuccess,
        description: copy.updateDescription,
        variant: "success",
      });
      closeCategoryEdit();
    } catch (error) {
      console.error("Failed to rename category", error);
      toast({
        title: copy.updateError,
        description: saveErrorDescription(error, "Category rename failed. Please try again."),
        variant: "error",
      });
    }
  };

  const handleTagRename = async () => {
    if (!activeTag) return;
    const newValue = tagValue.trim();
    if (!newValue) return;

    try {
      const updatedPosts: BlogPostResponse[] = [];
      for (const post of posts) {
        const tagList = (post.tags || "")
          .split(",")
          .map((tag) => tag.trim())
          .filter(Boolean);

        if (!tagList.some((tag) => normalize(tag) === normalize(activeTag))) {
          updatedPosts.push(post);
          continue;
        }

        const nextTags = tagList.map((tag) =>
          normalize(tag) === normalize(activeTag) ? newValue : tag
        );
        const updated = await adminApi.updateBlogPost(post.id, { tags: nextTags.join(", ") });
        updatedPosts.push(updated);
      }
      setPosts(updatedPosts);
      toast({
        title: copy.updateSuccess,
        description: copy.updateDescription,
        variant: "success",
      });
      closeTagEdit();
    } catch (error) {
      console.error("Failed to rename tag", error);
      toast({
        title: copy.updateError,
        description: saveErrorDescription(error, "Tag rename failed. Please try again."),
        variant: "error",
      });
    }
  };

  const handleCategoryDelete = async (category: string) => {
    const affected = posts.filter(
      (post) => (post.category || "").trim().toLowerCase() === normalize(category)
    );
    const shouldDelete = await confirmDialog({
      title: "Delete this category?",
      description: `"${category}" is removed from ${affected.length} ${
        affected.length === 1 ? "post" : "posts"
      }. The posts themselves are kept. There is no undo.`,
      confirmLabel: "Delete",
    });
    if (!shouldDelete) return;

    try {
      const updatedPosts: BlogPostResponse[] = [];
      for (const post of posts) {
        if ((post.category || "").trim().toLowerCase() !== normalize(category)) {
          updatedPosts.push(post);
          continue;
        }
        const updated = await adminApi.updateBlogPost(post.id, { category: null });
        updatedPosts.push(updated);
      }
      setPosts(updatedPosts);
      toast({
        title: copy.categoryDeletedTitle,
        description: copy.deletedDescription,
        variant: "success",
      });
    } catch (error) {
      console.error("Failed to delete category", error);
      toast({
        title: copy.updateError,
        description: saveErrorDescription(error, "Category delete failed. Please try again."),
        variant: "error",
      });
    }
  };

  const handleTagDelete = async (tag: string) => {
    const affected = posts.filter((post) =>
      (post.tags || "")
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean)
        .some((item) => normalize(item) === normalize(tag))
    );
    const shouldDelete = await confirmDialog({
      title: "Delete this tag?",
      description: `"${tag}" is removed from ${affected.length} ${
        affected.length === 1 ? "post" : "posts"
      }. The posts themselves are kept. There is no undo.`,
      confirmLabel: "Delete",
    });
    if (!shouldDelete) return;

    try {
      const updatedPosts: BlogPostResponse[] = [];
      for (const post of posts) {
        const tagList = (post.tags || "")
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean);

        if (!tagList.some((item) => normalize(item) === normalize(tag))) {
          updatedPosts.push(post);
          continue;
        }

        const nextTags = tagList.filter((item) => normalize(item) !== normalize(tag));
        const updated = await adminApi.updateBlogPost(post.id, { tags: nextTags.join(", ") });
        updatedPosts.push(updated);
      }
      setPosts(updatedPosts);
      toast({
        title: copy.tagDeletedTitle,
        description: copy.deletedDescription,
        variant: "success",
      });
    } catch (error) {
      console.error("Failed to delete tag", error);
      toast({
        title: copy.updateError,
        description: saveErrorDescription(error, "Tag delete failed. Please try again."),
        variant: "error",
      });
    }
  };

  const showCategorySearch = categories.length > 6;
  const showTagSearch = tags.length > 6;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold text-slate-900">{copy.title}</h2>
        <p className="mt-2 text-sm text-slate-500">{copy.subtitle}</p>
      </div>

      {loading ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <SkeletonRows rows={3} />
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <SkeletonRows rows={3} />
          </div>
        </div>
      ) : loadError ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-sm text-rose-700" role="alert">{loadError}</p>
          <button
            type="button"
            className={textActionClass}
            onClick={() => {
              setLoadError(null);
              setLoading(true);
              adminApi
                .getBlogPosts()
                .then(setPosts)
                .catch((error) => {
                  console.error("Failed to fetch blog posts", error);
                  setLoadError("Could not load posts. Check your connection and try again.");
                })
                .finally(() => setLoading(false));
            }}
          >
            Retry
          </button>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white">
            <div className="border-b border-slate-100 p-4">
              <h3 className="text-base font-semibold text-slate-900">Categories</h3>
              <p className="mt-0.5 text-sm text-slate-500">{copy.categoryHelp}</p>
              {showCategorySearch ? (
                <div className="relative mt-3">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden
                  />
                  <Input
                    value={categoryQuery}
                    onChange={(event) => setCategoryQuery(event.target.value)}
                    placeholder={copy.searchPlaceholder}
                    aria-label="Search categories"
                    className="pl-9"
                  />
                </div>
              ) : null}
            </div>
            <div className="p-4">
              {categories.length === 0 ? (
                <p className="py-4 text-sm text-slate-500">{copy.emptyCategories}</p>
              ) : filteredCategories.length === 0 ? (
                <p className="py-4 text-sm text-slate-500">No categories match this search.</p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {filteredCategories.map(([category, count]) => (
                    <TaxonomyRow
                      key={category}
                      name={category}
                      count={count}
                      isEditing={activeCategory === category}
                      editValue={categoryValue}
                      onEditValueChange={setCategoryValue}
                      onStartEdit={() => {
                        setActiveCategory(category);
                        setCategoryValue(category);
                      }}
                      onCancelEdit={closeCategoryEdit}
                      onSaveEdit={handleCategoryRename}
                      onDelete={() => void handleCategoryDelete(category)}
                    />
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white">
            <div className="border-b border-slate-100 p-4">
              <h3 className="text-base font-semibold text-slate-900">Tags</h3>
              <p className="mt-0.5 text-sm text-slate-500">{copy.tagHelp}</p>
              {showTagSearch ? (
                <div className="relative mt-3">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden
                  />
                  <Input
                    value={tagQuery}
                    onChange={(event) => setTagQuery(event.target.value)}
                    placeholder={copy.searchPlaceholder}
                    aria-label="Search tags"
                    className="pl-9"
                  />
                </div>
              ) : null}
            </div>
            <div className="p-4">
              {tags.length === 0 ? (
                <p className="py-4 text-sm text-slate-500">{copy.emptyTags}</p>
              ) : filteredTags.length === 0 ? (
                <p className="py-4 text-sm text-slate-500">No tags match this search.</p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {filteredTags.map(([tag, count]) => (
                    <TaxonomyRow
                      key={tag}
                      name={tag}
                      count={count}
                      isEditing={activeTag === tag}
                      editValue={tagValue}
                      onEditValueChange={setTagValue}
                      onStartEdit={() => {
                        setActiveTag(tag);
                        setTagValue(tag);
                      }}
                      onCancelEdit={closeTagEdit}
                      onSaveEdit={handleTagRename}
                      onDelete={() => void handleTagDelete(tag)}
                    />
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default BlogOrganizationManager;
