"use client";

import { TriangleAlert } from "lucide-react";
import { shareHost, splitAtLimit, platformLimits, type SharePlatform } from "./socialChecks";

interface SocialCardProps {
  platform: SharePlatform;
  title: string;
  description: string;
  slug: string;
  /** The post's own image, or null when the site default is what gets shared. */
  imageUrl: string | null;
  siteDefaultImage: string | null;
  onImageLoad: (dimensions: { width: number; height: number } | null) => void;
}

export const platformNames: Record<SharePlatform, string> = {
  x: "X",
  linkedin: "LinkedIn",
  whatsapp: "WhatsApp",
  google: "Google search result",
};

const CutText = ({ text, limit }: { text: string; limit: number }) => {
  const { visible, cut } = splitAtLimit(text, limit);
  return (
    <>
      {visible}
      {cut ? <span className="opacity-40 line-through">{cut}</span> : null}
      {cut ? "..." : null}
    </>
  );
};

/** A link-preview card drawn the way each platform composes one. */
const SocialCard = ({
  platform,
  title,
  description,
  slug,
  imageUrl,
  siteDefaultImage,
  onImageLoad,
}: SocialCardProps) => {
  const image = imageUrl ?? siteDefaultImage;
  const limits = platformLimits[platform];

  if (platform === "google") {
    return (
      <div className="max-w-[600px] font-sans" data-preview-platform={platform}>
        <p className="truncate text-[12px] leading-tight text-[#4d5156]">
          {shareHost} &rsaquo; blog &rsaquo; {slug}
        </p>
        <p data-preview-field="seo_title" className="mt-1 break-words text-[19px] leading-snug text-[#1a0dab]">
          <CutText text={title} limit={limits.title} />
        </p>
        <p data-preview-field="seo_description" className="mt-0.5 text-[13px] leading-snug text-[#4d5156]">
          {description ? <CutText text={description} limit={limits.description} /> : <span className="italic opacity-60">No description set</span>}
        </p>
      </div>
    );
  }

  return (
    <div data-preview-platform={platform} className="max-w-[520px]">
      <div
        data-preview-field={imageUrl ? "og_image_url" : "cover_image_url"}
        className="relative aspect-[1200/630] overflow-hidden rounded-t-xl bg-zinc-100"
      >
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={image}
            alt=""
            className="h-full w-full object-cover"
            onLoad={(event) => {
              const { naturalWidth, naturalHeight } = event.currentTarget;
              onImageLoad({ width: naturalWidth, height: naturalHeight });
            }}
            onError={() => onImageLoad(null)}
          />
        ) : null}
        {imageUrl ? null : (
          <span className="absolute inset-x-0 bottom-0 flex items-center gap-1.5 bg-amber-100/95 px-3 py-1.5 text-xs font-medium text-amber-800">
            <TriangleAlert className="h-3.5 w-3.5 shrink-0" />
            No post image: this is the site&apos;s default photo.
          </span>
        )}
      </div>
      <div className="rounded-b-xl border border-t-0 border-zinc-200 bg-white px-4 py-3">
        <p className="truncate text-[12px] leading-none text-zinc-500">{shareHost}</p>
        <p data-preview-field="seo_title" className="mt-2 break-words text-[15px] font-semibold leading-snug text-zinc-900">
          <CutText text={title} limit={limits.title} />
        </p>
        <p
          data-preview-field="seo_description"
          className="mt-1 line-clamp-3 text-[13px] leading-snug text-zinc-600"
        >
          {description ? (
            <CutText text={description} limit={limits.description} />
          ) : (
            <span className="italic opacity-60">No description set</span>
          )}
        </p>
      </div>
    </div>
  );
};

export default SocialCard;
