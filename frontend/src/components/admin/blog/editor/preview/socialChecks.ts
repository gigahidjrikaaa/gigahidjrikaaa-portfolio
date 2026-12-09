import { SITE_URL } from "@/lib/site";

export type SharePlatform = "x" | "linkedin" | "whatsapp" | "google";

export type CheckStatus = "ok" | "warn" | "bad";

export interface SocialCheck {
  id: string;
  status: CheckStatus;
  label: string;
  detail: string;
}

/**
 * Where each platform tends to cut text. These are close approximations, not
 * published guarantees: platforms change them and measure in pixels.
 */
export const platformLimits: Record<SharePlatform, { title: number; description: number }> = {
  x: { title: 70, description: 200 },
  linkedin: { title: 70, description: 200 },
  whatsapp: { title: 65, description: 136 },
  google: { title: 60, description: 160 },
};

export const shareHost = (() => {
  try {
    return new URL(SITE_URL).host;
  } catch {
    return "gigahidjrikaaa.my.id";
  }
})();

/** The same fallback chain the post page's metadata uses. */
export const shareTitle = (values: { title?: string; seo_title?: string }) =>
  values.seo_title?.trim() || values.title?.trim() || "Untitled post";

export const shareDescription = (values: { excerpt?: string; seo_description?: string }) =>
  values.seo_description?.trim() || values.excerpt?.trim() || "";

export const shareImageSource = (values: { cover_image_url?: string; og_image_url?: string }) => {
  const openGraph = values.og_image_url?.trim();
  if (openGraph) return { url: openGraph, source: "og" as const };
  const cover = values.cover_image_url?.trim();
  if (cover) return { url: cover, source: "cover" as const };
  return { url: null, source: "none" as const };
};

export const splitAtLimit = (value: string, limit: number) => {
  const characters = Array.from(value);
  return characters.length <= limit
    ? { visible: value, cut: "" }
    : { visible: characters.slice(0, limit).join(""), cut: characters.slice(limit).join("") };
};

interface SharingInput {
  title: string;
  description: string;
  imageSource: "og" | "cover" | "none";
  imageDimensions: { width: number; height: number } | null;
}

/** Pass or warn checks, each with the reason in words so color is never the only signal. */
export function evaluateSharing({ title, description, imageSource, imageDimensions }: SharingInput): SocialCheck[] {
  const checks: SocialCheck[] = [];

  if (title.trim().length === 0) {
    checks.push({ id: "title", status: "bad", label: "No title", detail: "The page title is empty." });
  } else if (title.length <= platformLimits.google.title) {
    checks.push({ id: "title", status: "ok", label: `${title.length} characters`, detail: "Short enough for every platform." });
  } else if (title.length <= 70) {
    checks.push({ id: "title", status: "warn", label: `${title.length} characters`, detail: "Long. Search results cut it near 60." });
  } else {
    checks.push({ id: "title", status: "bad", label: `${title.length} characters`, detail: "Too long. X, LinkedIn and WhatsApp cut it near 70." });
  }

  if (description.trim().length === 0) {
    checks.push({ id: "description", status: "bad", label: "No description", detail: "Search engines pick text from the page instead." });
  } else if (description.length > platformLimits.google.description) {
    checks.push({ id: "description", status: "warn", label: `${description.length} characters`, detail: "Long. Search results stop near 160." });
  } else if (description.length < 120) {
    checks.push({ id: "description", status: "warn", label: `${description.length} characters`, detail: "Short. There is room for detail up to 160." });
  } else {
    checks.push({ id: "description", status: "ok", label: `${description.length} characters`, detail: "A good length for results and previews." });
  }

  if (imageSource === "none") {
    checks.push({ id: "image", status: "bad", label: "No image", detail: "This link shares the site's default photo." });
  } else {
    const from = imageSource === "og" ? "Open Graph image" : "cover image";
    const { width, height } = imageDimensions ?? { width: 0, height: 0 };
    const ratio = height > 0 ? width / height : 0;

    if (imageDimensions && Math.abs(ratio / (1200 / 630) - 1) > 0.03) {
      checks.push({ id: "image", status: "warn", label: "Will be cropped", detail: `Uses the ${from} (${width}x${height}). Link previews crop to 1200x630.` });
    } else if (imageDimensions && (width < 1200 || height < 630)) {
      checks.push({ id: "image", status: "warn", label: "Low resolution", detail: `Uses the ${from} (${width}x${height}), below 1200x630. It may look blurry.` });
    } else {
      checks.push({ id: "image", status: "ok", label: "Image ready", detail: `Uses the ${from}${imageDimensions ? ` (${width}x${height})` : ""}.` });
    }
  }

  return checks;
}
