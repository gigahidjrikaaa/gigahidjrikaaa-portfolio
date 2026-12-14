"use client";

import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import { BlogPostResponse } from "@/services/api";
import { ArrowUpRight, ExternalLink, Newspaper } from "lucide-react";
import { EASE_OUT } from "@/lib/motion";
import { formatPostDate, parseList, postExcerpt } from "@/lib/blogContent";

/** Branded stand-in for posts without a cover: faint orbit rings + icon. */
const CoverPlaceholder = () => (
  <div className="relative flex h-full w-full items-center justify-center bg-gradient-to-br from-zinc-50 to-zinc-100">
    <div aria-hidden className="absolute left-[12%] top-[18%] h-28 w-28 rounded-full border border-zinc-200" />
    <div aria-hidden className="absolute bottom-[14%] right-[16%] h-16 w-16 rounded-full border border-dashed border-zinc-200" />
    <Newspaper className="h-9 w-9 text-zinc-300" />
  </div>
);

interface BlogCardProps {
  post: BlogPostResponse;
  /** Admin preview: identical markup, but nothing navigates away from the editor. */
  preview?: boolean;
}

const CardBody = ({ post, preview }: Pick<BlogCardProps, "post" | "preview">) => {
  const publishedAt = formatPostDate(post.published_at || post.created_at);
  const tags = parseList(post.tags);
  const isExternal = post.is_external && post.external_url;

  return (
    <>
      <div
        data-preview-field="cover_image_url"
        className="relative aspect-[16/9] w-full overflow-hidden bg-gray-100"
      >
        {post.cover_image_url ? (
          <Image
            src={post.cover_image_url}
            alt={post.title}
            fill
            unoptimized={preview}
            className="object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="h-full w-full transition-transform duration-500 group-hover:scale-[1.03]">
            <CoverPlaceholder />
          </div>
        )}
        {/* Top-left badges */}
        <div className="absolute left-4 top-4 flex flex-wrap gap-2">
          {post.is_featured && (
            <span
              data-preview-field="is_featured"
              className="rounded-full bg-zinc-900 px-3 py-1 text-xs font-semibold text-white shadow"
            >
              Featured
            </span>
          )}
          {post.category && (
            <span
              data-preview-field="category"
              className="rounded-full bg-white/90 px-3 py-1 text-xs font-semibold text-gray-900 shadow"
            >
              {post.category}
            </span>
          )}
        </div>
        {/* External source badge — top-right */}
        {isExternal && (
          <div className="absolute right-4 top-4">
            <span
              data-preview-field="external_source"
              className="inline-flex items-center gap-1 rounded-full bg-gray-900/80 px-3 py-1 text-xs font-semibold text-white shadow backdrop-blur-sm"
            >
              {post.external_source || "External"} <ExternalLink className="h-3 w-3" />
            </span>
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col p-6">
        <div className="flex items-center gap-3 text-xs text-gray-500">
          {publishedAt && <span>{publishedAt}</span>}
          {post.reading_time_minutes ? (
            <>
              <span aria-hidden>·</span>
              <span className="tabular-nums">{post.reading_time_minutes} min read</span>
            </>
          ) : null}
        </div>
        <h3
          data-preview-field="title"
          className="mt-3 text-lg font-semibold leading-snug tracking-tight text-gray-900"
        >
          {post.title}
        </h3>
        {postExcerpt(post) && (
          <p data-preview-field="excerpt" className="mt-3 text-sm text-gray-600 line-clamp-3">
            {postExcerpt(post)}
          </p>
        )}

        {tags.length > 0 && (
          <div data-preview-field="tags" className="mt-4 flex flex-wrap gap-2">
            {tags.slice(0, 3).map((tag) => (
              <span key={tag} className="rounded-full bg-gray-100 px-3 py-1 text-xs text-gray-600">
                #{tag}
              </span>
            ))}
          </div>
        )}

        <div className="mt-auto flex items-center gap-1.5 pt-6 text-sm font-semibold text-gray-900">
          {isExternal ? (
            <>
              Read on {post.external_source || "External Site"}
              <ExternalLink className="h-3 w-3" />
            </>
          ) : (
            <>
              Read more
              <ArrowUpRight className="h-4 w-4 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </>
          )}
        </div>
      </div>
    </>
  );
};

const BlogCard = ({ post, preview = false }: BlogCardProps) => {
  const isExternal = post.is_external && post.external_url;
  const sharedClass =
    "group flex h-full flex-col overflow-hidden rounded-3xl border border-gray-200 bg-white shadow-sm transition-all hover:-translate-y-1 hover:shadow-lg";
  const label = `Read "${post.title}"`;

  const inner = preview ? (
    <div className={sharedClass} role="img" aria-label={label}>
      <CardBody post={post} preview={preview} />
    </div>
  ) : isExternal ? (
    <a
      href={post.external_url!}
      target="_blank"
      rel="noopener noreferrer"
      className={sharedClass}
      aria-label={`Read "${post.title}" on ${post.external_source ?? "external site"} (opens in new tab)`}
    >
      <CardBody post={post} />
    </a>
  ) : (
    <Link href={`/blog/${post.slug}`} className={sharedClass} aria-label={label}>
      <CardBody post={post} />
    </Link>
  );

  // The scroll-reveal wrapper has no viewport to observe inside the editor pane.
  if (preview) {
    return <div className="h-full">{inner}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.55, ease: EASE_OUT }}
      className="h-full"
    >
      {inner}
    </motion.div>
  );
};

export default BlogCard;
