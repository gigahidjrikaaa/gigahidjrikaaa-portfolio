"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { useFormContext } from "react-hook-form";
import { Cloud, FolderOpen, ImagePlus, Loader2, TriangleAlert, Upload, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { adminApi } from "@/services/api";
import { openGoogleDrivePicker } from "@/lib/googleDrivePicker";
import { openMediaLibrary } from "@/lib/cloudinaryWidget";
import { cn } from "@/lib/utils";
import { ConfirmDialog } from "./EditorDialog";
import DropdownMenu from "./DropdownMenu";
import FieldShell from "./FieldShell";
import { errorMessage, uploadBlogImage } from "./uploadBlogImage";
import { useEditorStore, type EditorFieldId } from "./editorStore";

type ImageStatus = "loading" | "ok" | "broken";

interface ImageFieldProps {
  name: "cover_image_url" | "og_image_url";
  fieldId: EditorFieldId;
  label: string;
  hint: string;
  /** `og` is the 1200x630 share image; `cover` is the 16:9 card and article image. */
  variant: "cover" | "og";
}

const isImageFile = (file: File | undefined) => Boolean(file && file.type.startsWith("image/"));

/**
 * One field for both post images: URL, upload, paste, drag-drop and the media
 * libraries all write to the same input. The thumbnail reports whether the
 * image loads and whether its size and ratio suit where it will be shown.
 */
const ImageField = ({ name, fieldId, label, hint, variant }: ImageFieldProps) => {
  const { register, setValue, watch, formState } = useFormContext();
  const { toast } = useToast();
  const addPendingUpload = useEditorStore((state) => state.addPendingUpload);

  const url = (watch(name) as string | undefined) || "";
  const error = formState.errors[name]?.message as string | undefined;

  const [status, setStatus] = useState<ImageStatus>("loading");
  const [dimensions, setDimensions] = useState<{ w: number; h: number } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME || "";
  const cloudApiKey = process.env.NEXT_PUBLIC_CLOUDINARY_API_KEY || "";
  const googleClientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || "";
  const googleApiKey = process.env.NEXT_PUBLIC_GOOGLE_API_KEY || "";

  useEffect(() => {
    setStatus(url ? "loading" : "ok");
    setDimensions(null);
  }, [url]);

  const issues = useMemo(() => {
    if (status !== "ok" || !dimensions) return [];
    const target = variant === "og" ? 1200 / 630 : 16 / 9;
    const minHeight = variant === "og" ? 630 : 675;
    const ratioLabel = variant === "og" ? "1.91:1" : "16:9";
    const found: string[] = [];

    if (Math.abs(dimensions.w / dimensions.h / target - 1) > 0.03) {
      found.push(
        `Not ${ratioLabel} (${dimensions.w}x${dimensions.h}). It will be cropped ${
          variant === "og" ? "in link previews" : "on cards and in the article"
        }.`
      );
    }
    if (dimensions.w < 1200 || dimensions.h < minHeight) {
      found.push(
        `Smaller than 1200x${minHeight}. It may look soft on large screens and in link previews.`
      );
    }
    return found;
  }, [status, dimensions, variant]);

  const setImage = (nextUrl: string) =>
    setValue(name, nextUrl, { shouldValidate: true, shouldDirty: true });

  const upload = async (file: File) => {
    setUploading(true);
    addPendingUpload(1);
    try {
      setImage((await uploadBlogImage(file)).url);
      toast({ title: "Image uploaded", variant: "success" });
    } catch (err) {
      toast({
        title: "Upload failed",
        description: errorMessage(err, "Could not upload the image."),
        variant: "error",
      });
    } finally {
      setUploading(false);
      addPendingUpload(-1);
    }
  };

  const handlePaste = (event: React.ClipboardEvent<HTMLInputElement>) => {
    const item = Array.from(event.clipboardData.items).find((entry) => entry.type.startsWith("image/"));
    const file = item?.getAsFile();
    if (!file) return;
    event.preventDefault();
    void upload(file);
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragOver(false);
    const file = Array.from(event.dataTransfer.files).find(isImageFile);
    if (!file) {
      toast({ title: "Not an image", description: "Drop an image file.", variant: "error" });
      return;
    }
    void upload(file);
  };

  const deleteFromLibrary = async () => {
    setConfirmDelete(false);
    setDeleting(true);
    try {
      const response = await adminApi.getMediaAssets({ q: url, page_size: 50 });
      const asset = response.items.find((item) => item.url === url);
      if (asset) {
        await adminApi.deleteMediaAsset(asset.id);
        toast({
          title: "Image deleted",
          description: "Removed from the media library and cleared from this field.",
          variant: "success",
        });
      } else {
        toast({
          title: "No library record found",
          description: "The field was cleared, but there was no stored copy to delete.",
          variant: "info",
        });
      }
      setImage("");
    } catch (err) {
      toast({
        title: "Delete failed",
        description: errorMessage(err, "Could not remove the image from the library."),
        variant: "error",
      });
    } finally {
      setDeleting(false);
    }
  };

  const pickFromCloudinary = async () => {
    try {
      await openMediaLibrary(
        { cloud_name: cloudName, api_key: cloudApiKey, multiple: false },
        (assets) => {
          const picked = assets?.[0];
          const nextUrl = picked?.secure_url || picked?.url;
          if (nextUrl) setImage(nextUrl);
        }
      );
    } catch (err) {
      toast({
        title: "Cloudinary",
        description: errorMessage(err, "The media library could not be opened."),
        variant: "error",
      });
    }
  };

  const pickFromDrive = () =>
    openGoogleDrivePicker({
      clientId: googleClientId,
      apiKey: googleApiKey,
      onPick: setImage,
      onError: (message) => toast({ title: "Google Drive", description: message, variant: "error" }),
    });

  const libraryItems = [
    {
      label: "Cloudinary library",
      icon: <Cloud />,
      disabled: !(cloudName && cloudApiKey),
      hint: "Set NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME and NEXT_PUBLIC_CLOUDINARY_API_KEY to enable.",
      onSelect: () => void pickFromCloudinary(),
    },
    {
      label: "Google Drive",
      icon: <FolderOpen />,
      disabled: !(googleClientId && googleApiKey),
      hint: "Set NEXT_PUBLIC_GOOGLE_CLIENT_ID and NEXT_PUBLIC_GOOGLE_API_KEY to enable.",
      onSelect: pickFromDrive,
    },
  ];

  return (
    <FieldShell fieldId={fieldId} label={label} hint={hint} error={error}>
      {({ describedBy, invalid }) => (
        <>
          <div
            className={cn(
              "relative aspect-video w-full overflow-hidden rounded-lg border border-dashed bg-slate-50 transition",
              dragOver ? "border-slate-900 bg-slate-100" : "border-slate-300"
            )}
            onDragOver={(event) => {
              event.preventDefault();
              event.dataTransfer.dropEffect = "copy";
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={handleDrop}
          >
            {url ? (
              status === "broken" ? (
                <div className="flex h-full flex-col items-center justify-center gap-1 px-6 text-center">
                  <TriangleAlert className="h-5 w-5 text-rose-500" />
                  <p className="text-xs font-medium text-rose-700">This URL does not load an image.</p>
                  <p className="text-xs text-slate-500">Check the link, or upload a file instead.</p>
                </div>
              ) : (
                <Image
                  key={url}
                  src={url}
                  alt=""
                  fill
                  unoptimized
                  className={cn("object-cover", status !== "ok" && "opacity-0")}
                  onLoad={(event) => {
                    const image = event.currentTarget;
                    setDimensions({ w: image.naturalWidth, h: image.naturalHeight });
                    setStatus("ok");
                  }}
                  onError={() => setStatus("broken")}
                />
              )
            ) : (
              <div className="flex h-full flex-col items-center justify-center gap-1.5 px-6 text-center">
                <ImagePlus className="h-5 w-5 text-slate-400" />
                <p className="text-xs font-medium text-slate-600">No image yet</p>
                <p className="text-xs text-slate-500">Paste a URL, drop a file here, or use Upload.</p>
              </div>
            )}
            {status === "ok" && dimensions ? (
              <span className="absolute bottom-1.5 right-1.5 rounded bg-slate-900/75 px-1.5 py-0.5 text-[10px] font-medium tabular-nums text-white">
                {dimensions.w}x{dimensions.h}
              </span>
            ) : null}
            {uploading ? (
              <div className="absolute inset-0 flex items-center justify-center gap-2 bg-slate-900/60 text-xs font-medium text-white">
                <Loader2 className="h-4 w-4 animate-spin" /> Uploading...
              </div>
            ) : null}
          </div>

          <div className="flex flex-wrap gap-2">
            <Input
              id={name}
              type="url"
              placeholder="https://..."
              className="min-w-[12rem] flex-1"
              aria-invalid={invalid}
              aria-describedby={describedBy}
              {...register(name)}
              onPaste={handlePaste}
            />
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (file) void upload(file);
              }}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload /> Upload
            </Button>
            <DropdownMenu
              label="Choose from a library"
              trigger={
                <>
                  <FolderOpen /> Library
                </>
              }
              items={libraryItems}
            />
            <Button type="button" variant="ghost" size="sm" disabled={!url || uploading} onClick={() => setImage("")}>
              <X /> Remove
            </Button>
          </div>

          {issues.map((issue) => (
            <p key={issue} className="flex items-start gap-1.5 text-xs text-amber-700">
              <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              {issue}
            </p>
          ))}

          {url ? (
            <button
              type="button"
              disabled={deleting}
              onClick={() => setConfirmDelete(true)}
              className="text-xs text-slate-500 underline-offset-2 hover:text-rose-600 hover:underline"
            >
              Delete this image from the media library
            </button>
          ) : null}

          <ConfirmDialog
            open={confirmDelete}
            title="Delete from the media library?"
            description="This removes the stored file, not just the reference here. Any other post or project that uses this image will show a broken image."
            confirmLabel="Delete image"
            tone="danger"
            onCancel={() => setConfirmDelete(false)}
            onConfirm={() => void deleteFromLibrary()}
          />
        </>
      )}
    </FieldShell>
  );
};

export default ImageField;
