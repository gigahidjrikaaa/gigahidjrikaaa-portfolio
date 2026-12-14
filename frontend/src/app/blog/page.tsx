import type { Metadata } from "next";
import { apiService } from "@/services/api";
import BlogCard from "@/components/BlogCard";
import FeaturedCard from "@/components/blog/FeaturedCard";
import Link from "next/link";
import { Search } from "lucide-react";

export const metadata: Metadata = {
  title: "Blog | Giga Hidjrika",
  description: "Articles on AI, blockchain, product strategy, and engineering leadership.",
  alternates: {
    canonical: "/blog",
  },
  openGraph: {
    title: "Blog | Giga Hidjrika",
    description: "Articles on AI, blockchain, product strategy, and engineering leadership.",
    url: "/blog",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Blog | Giga Hidjrika",
    description: "Articles on AI, blockchain, product strategy, and engineering leadership.",
  },
};

const pageSize = 9;

const getBlogData = async (page: number, category?: string, q?: string) => {
  const data = await apiService.getBlogPostsPaged({
    page,
    page_size: pageSize,
    category,
    q,
  });
  return data;
};

const buildPagination = (page: number, totalPages: number) => {
  const pages: number[] = [];
  const start = Math.max(1, page - 2);
  const end = Math.min(totalPages, page + 2);
  for (let i = start; i <= end; i += 1) pages.push(i);
  return pages;
};

interface BlogPageProps {
  searchParams?: Promise<{ page?: string; category?: string; q?: string }>;
}

export default async function BlogPage({ searchParams }: BlogPageProps) {
  const resolvedSearchParams = await searchParams;
  const page = Number(resolvedSearchParams?.page || "1");
  const category = resolvedSearchParams?.category;
  const q = resolvedSearchParams?.q;
  const data = await getBlogData(page, category, q);

  const categories = data.categories ?? [];
  const featured = data.featured ?? [];
  const featuredIds = new Set(featured.map((p) => p.id));

  // Posts already shown in the featured hero don't repeat in the grid.
  const gridItems = data.items.filter((p) => !featuredIds.has(p.id));
  const pagination = buildPagination(data.page, data.total_pages);
  const querySuffix = `${category ? `&category=${category}` : ""}${q ? `&q=${q}` : ""}`;

  return (
    <section className="min-h-screen bg-white pt-32">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        {/* Editorial header */}
        <header className="max-w-2xl">
          <h1 className="text-4xl font-semibold tracking-tight text-zinc-900 md:text-5xl">
            Insights &amp; Case Studies
          </h1>
          <p className="mt-4 max-w-[60ch] text-zinc-600 leading-relaxed">
            Research-backed thinking on AI systems, product strategy, and the future of
            decentralized tech.
          </p>
        </header>

        {/* Filter row: category pills + search */}
        <div className="mt-10 flex flex-wrap items-center gap-3 border-y border-zinc-100 py-5">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/blog"
              className={`rounded-full px-4 py-2 text-sm font-medium transition-colors ${
                !category ? "bg-zinc-900 text-white" : "text-zinc-600 hover:bg-zinc-100"
              }`}
            >
              All
            </Link>
            {categories.map((cat) => (
              <Link
                key={cat}
                href={`/blog?category=${cat}`}
                className={`rounded-full px-4 py-2 text-sm font-medium transition-colors ${
                  category === cat ? "bg-zinc-900 text-white" : "text-zinc-600 hover:bg-zinc-100"
                }`}
              >
                {cat}
              </Link>
            ))}
          </div>
          <form action="/blog" method="get" className="ml-auto flex items-center gap-2">
            {category ? <input type="hidden" name="category" value={category} /> : null}
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
              <input
                type="search"
                name="q"
                defaultValue={q}
                placeholder="Search posts..."
                className="h-10 w-48 rounded-lg border border-zinc-200 bg-white pl-10 pr-4 text-sm transition-colors focus:border-zinc-900 focus:outline-none md:w-56"
              />
            </div>
            <button
              type="submit"
              className="h-10 rounded-lg bg-zinc-900 px-5 text-sm font-semibold text-white transition-colors hover:bg-zinc-800"
            >
              Search
            </button>
          </form>
        </div>

        {/* Content */}
        {data.items.length === 0 ? (
          <div className="mt-12 rounded-2xl border border-dashed border-zinc-300 p-14 text-center text-zinc-500">
            No posts yet. Check back soon.
          </div>
        ) : (
          <div className="mt-12 space-y-12">
            {featured.length > 0 && <FeaturedCard post={featured[0]} />}

            {gridItems.length > 0 && (
              <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
                {gridItems.map((post) => (
                  <BlogCard key={post.id} post={post} />
                ))}
              </div>
            )}

            {gridItems.length === 0 && featured.length === 0 && (
              <div className="rounded-2xl border border-dashed border-zinc-300 p-14 text-center text-zinc-500">
                Nothing here yet.
              </div>
            )}
          </div>
        )}

        {/* Pagination */}
        {data.total_pages > 1 && (
          <div className="mt-14 flex flex-wrap items-center justify-center gap-2 border-t border-zinc-100 pt-10">
            {data.page > 1 && (
              <Link
                href={`/blog?page=${data.page - 1}${querySuffix}`}
                className="rounded-lg border border-zinc-200 px-5 py-2 text-sm text-zinc-600 transition-colors hover:border-zinc-400 hover:text-zinc-900"
              >
                Previous
              </Link>
            )}
            {pagination.map((p) => (
              <Link
                key={p}
                href={`/blog?page=${p}${querySuffix}`}
                className={`rounded-lg px-4 py-2 text-sm transition-colors ${
                  p === data.page
                    ? "bg-zinc-900 text-white"
                    : "text-zinc-600 hover:bg-zinc-100"
                }`}
              >
                {p}
              </Link>
            ))}
            {data.page < data.total_pages && (
              <Link
                href={`/blog?page=${data.page + 1}${querySuffix}`}
                className="rounded-lg border border-zinc-200 px-5 py-2 text-sm text-zinc-600 transition-colors hover:border-zinc-400 hover:text-zinc-900"
              >
                Next
              </Link>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
