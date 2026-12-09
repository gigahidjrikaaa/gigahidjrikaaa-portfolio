import { adminApi, MediaAssetResponse } from "@/services/api";

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
export const ACCEPTED_IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif", "image/avif"];

export class ImageUploadError extends Error {}

/** Returns why the file cannot be uploaded, or null when it can. */
export function rejectImageFile(file: File): string | null {
  if (!file.type.startsWith("image/")) return "That file is not an image.";
  if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
    return "Use a PNG, JPG, WebP, GIF or AVIF image.";
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return `That image is ${Math.round(file.size / (1024 * 1024))} MB. The limit is 10 MB.`;
  }
  return null;
}

export { errorMessage } from "./errors";

/** Uploads into the blog folder of the media library and returns the stored asset. */
export async function uploadBlogImage(file: File): Promise<MediaAssetResponse> {
  const problem = rejectImageFile(file);
  if (problem) throw new ImageUploadError(problem);

  try {
    return await adminApi.uploadMediaAsset(file, { title: file.name, folder: "blog" });
  } catch (error) {
    const message = error instanceof Error ? error.message : undefined;
    throw new ImageUploadError(
      message && !message.startsWith("API Error") ? message : "The upload failed. Please try again."
    );
  }
}
