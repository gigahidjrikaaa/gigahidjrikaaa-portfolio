import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { BlogPostResponse } from "@/services/api";
import { formatPostDate, postExcerpt } from "@/lib/blogContent";

interface FeaturedCardProps {
  post: BlogPostResponse;
  /** Admin preview: identical markup, but nothing navigates away from the editor. */
  preview?: boolean;
}

/** Large editorial hero card for the featured post. Shared by /blog and the admin preview. */
const FeaturedCard = ({ post, preview = false }: FeaturedCardProps) => {
  const publishedAt = formatPostDate(post.published_at || post.created_at);
  const isExternal = post.is_external && post.external_url;
  const href = isExternal ? post.external_url! : `/blog/${post.slug}`;
  const cover = post.og_image_url || post.cover_image_url;
  const readTime = post.reading_time_minutes ? `${post.reading_time_minutes} min read` : null;

  const body = (
    <>
      <div
        data-preview-field="og_image_url"
        className={cover ? "relative min-h-[280px] overflow-hidden lg:min-h-full" : "hidden"}
      >
        {cover ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={cover}
            alt=""
            loading={preview ? "eager" : undefined}
            className="absolute inset-0 h-full w-full object-cover grayscale transition-all duration-700 ease-out group-hover:scale-[1.02] group-hover:grayscale-0"
          />
        ) : null}
      </div>
      <div className="flex flex-1 flex-col justify-center p-8 md:p-10">
        <div className="flex items-center gap-3">
          <span
            data-preview-field="is_featured"
            className="inline-flex items-center gap-1.5 rounded-full bg-zinc-900 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-white"
          >
            Featured
          </span>
          {post.category ? (
            <span
              data-preview-field="category"
              className="rounded-full bg-zinc-100 px-3 py-1 text-[11px] font-semibold text-zinc-600"
            >
              {post.category}
            </span>
          ) : null}
        </div>
        <h2
          data-preview-field="title"
          className="mt-5 text-2xl font-semibold tracking-tight text-gray-900 md:text-3xl"
        >
          {post.title}
        </h2>
        {postExcerpt(post) ? (
          <p
            data-preview-field="excerpt"
            className="mt-3 text-[15px] leading-relaxed text-gray-600 line-clamp-3"
          >
            {postExcerpt(post)}
          </p>
        ) : null}
        <div className="mt-6 flex items-center gap-2 text-xs text-gray-500">
          {publishedAt ? <span>{publishedAt}</span> : null}
          {readTime ? (
            <>
              <span aria-hidden>·</span>
              <span className="tabular-nums">{readTime}</span>
            </>
          ) : null}
        </div>
        <span className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-gray-900">
          {isExternal ? `Read on ${post.external_source || "External Site"}` : "Read the article"}
          <ArrowUpRight className="h-4 w-4 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
        </span>
      </div>
    </>
  );

  const classes =
    "group grid overflow-hidden rounded-3xl border border-gray-200 bg-white shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-xl lg:grid-cols-[1fr_1.1fr]";
  const label = `Read "${post.title}"`;

  if (preview) {
    return (
      <div className={classes} role="img" aria-label={label}>
        {body}
      </div>
    );
  }

  return isExternal ? (
    <a href={href} target="_blank" rel="noopener noreferrer" className={classes} aria-label={label}>
      {body}
    </a>
  ) : (
    <Link href={href} className={classes} aria-label={label}>
      {body}
    </Link>
  );
};

export default FeaturedCard;
