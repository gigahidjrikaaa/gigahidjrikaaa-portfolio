import type { Metadata } from "next";
import { apiService } from "@/services/api";
import { redirect } from "next/navigation";
import BlogArticle from "@/components/blog/BlogArticle";
import { parseList } from "@/lib/blogContent";

interface BlogDetailProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: BlogDetailProps): Promise<Metadata> {
  const { slug } = await params;
  const post = await apiService.getBlogPostBySlug(slug);
  const title = post.seo_title || post.title;
  const description = post.seo_description || post.excerpt || "";
  const ogImage = post.og_image_url || post.cover_image_url || undefined;

  return {
    title,
    description,
    alternates: { canonical: `/blog/${post.slug}` },
    openGraph: {
      title,
      description,
      url: `/blog/${post.slug}`,
      type: "article",
      images: ogImage ? [ogImage] : undefined,
    },
    twitter: {
      card: ogImage ? "summary_large_image" : "summary",
      title,
      description,
      images: ogImage ? [ogImage] : undefined,
    },
    keywords: post.seo_keywords ? parseList(post.seo_keywords) : undefined,
  };
}

export default async function BlogDetailPage({ params }: BlogDetailProps) {
  const { slug } = await params;
  const post = await apiService.getBlogPostBySlug(slug);

  if (post.is_external && post.external_url) {
    redirect(post.external_url);
  }

  const related = await apiService.getRelatedBlogPosts(slug);
  const publishedAt = post.published_at || post.created_at;
  const imageUrl = post.og_image_url || post.cover_image_url || undefined;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: post.title,
    description: post.excerpt || "",
    datePublished: publishedAt,
    dateModified: post.updated_at,
    author: {
      "@type": "Person",
      name: "Giga Hidjrika",
    },
    image: imageUrl ? [imageUrl] : undefined,
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": `/blog/${post.slug}`,
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <BlogArticle post={post} related={related} />
    </>
  );
}
