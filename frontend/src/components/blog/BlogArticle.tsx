import Image from "next/image";
import Link from "next/link";
import { useMemo } from "react";
import { BlogPostResponse } from "@/services/api";
import { formatPostDate, parseList } from "@/lib/blogContent";
import BlogCard from "@/components/BlogCard";
import LikeButton from "@/components/blog/LikeButton";
import ViewTracker from "@/components/blog/ViewTracker";

interface BlogArticleProps {
  post: BlogPostResponse;
  related?: BlogPostResponse[];
  /**
   * Admin preview: no view tracking, the like button and links are inert.
   * The markup is otherwise the same as the public page.
   */
  preview?: boolean;
  /** Shown instead of nothing when there are no related posts. Used by the admin preview. */
  relatedEmpty?: React.ReactNode;
}

/** The article page. Shared by /blog/[slug] and the admin editor preview. */
const BlogArticle = ({ post, related = [], preview = false, relatedEmpty = null }: BlogArticleProps) => {
  const publishedAt = formatPostDate(post.published_at || post.created_at, { month: "long" });
  const tags = parseList(post.tags);
  const likeCount = post.like_count ?? 0;
  // Stable until the text changes, so the live preview does not reload the
  // embeds and images inside the body on every unrelated keystroke.
  const body = useMemo(() => ({ __html: post.content || "" }), [post.content]);

  return (
    <article className={preview ? "bg-white py-24" : "min-h-screen bg-white py-24"}>
      {preview ? null : <ViewTracker slug={post.slug} />}
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-wrap items-center gap-4 text-sm text-gray-500">
          {preview ? (
            <span className="font-semibold text-gray-900">Blog</span>
          ) : (
            <Link href="/blog" className="font-semibold text-gray-900 hover:underline">Blog</Link>
          )}
          <span>/</span>
          <span data-preview-field="category">{post.category || "Insights"}</span>
        </div>

        <header className="max-w-3xl">
          {post.is_featured && (
            <span
              data-preview-field="is_featured"
              className="inline-flex items-center rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-700"
            >
              Featured
            </span>
          )}
          <h1 data-preview-field="title" className="text-4xl font-semibold text-gray-900 sm:text-5xl">
            {post.title}
          </h1>
          {post.excerpt && (
            <p data-preview-field="excerpt" className="mt-4 text-lg text-gray-600">
              {post.excerpt}
            </p>
          )}
          <div className="mt-4 flex flex-wrap items-center gap-4 text-sm text-gray-500">
            {publishedAt ? (
              <span>{publishedAt}</span>
            ) : null}
            {post.reading_time_minutes ? <span>{post.reading_time_minutes} min read</span> : null}
            {post.view_count ? <span>{post.view_count} views</span> : null}
          </div>
          <div className="mt-4">
            {preview ? (
              <span
                className="inline-flex cursor-default items-center gap-2 rounded-full border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-700"
                aria-label={`${likeCount} likes`}
              >
                ❤️ {likeCount}
              </span>
            ) : (
              <LikeButton slug={post.slug} initialCount={likeCount} />
            )}
          </div>
        </header>

        {post.cover_image_url && (
          <div
            data-preview-field="cover_image_url"
            className="relative mt-10 aspect-[16/9] w-full overflow-hidden rounded-3xl"
          >
            <Image
              src={post.cover_image_url}
              alt={post.title}
              fill
              unoptimized={preview}
              className="object-cover"
            />
          </div>
        )}

        <section
          data-preview-field="content"
          className="article-body prose prose-lg mt-10 max-w-3xl"
          dangerouslySetInnerHTML={body}
        />

        {tags.length > 0 && (
          <div data-preview-field="tags" className="mt-10 flex flex-wrap gap-2">
            {tags.map((tag) => (
              <span key={tag} className="rounded-full bg-gray-100 px-3 py-1 text-sm text-gray-600">
                #{tag}
              </span>
            ))}
          </div>
        )}

        {related.length > 0 && (
          <section className="mt-16">
            <h2 className="text-2xl font-semibold text-gray-900">Related posts</h2>
            <div className="mt-6 grid gap-6 md:grid-cols-2">
              {related.map((item) => (
                <BlogCard key={item.id} post={item} preview={preview} />
              ))}
            </div>
          </section>
        )}

        {related.length === 0 && relatedEmpty}
      </div>
    </article>
  );
};

export default BlogArticle;
