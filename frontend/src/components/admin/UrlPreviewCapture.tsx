"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { adminApi } from "@/services/api";
import AdminField from "@/components/admin/form/AdminField";
import { inputClass } from "@/components/admin/form/styles";
import { Camera, Loader2, RefreshCw, Search } from "lucide-react";

type ImageTarget = "image_url" | "thumbnail_url" | "ui_image_url";

interface UrlPreviewCaptureProps {
  liveUrl: string;
  onUse: (imageUrl: string, target: ImageTarget) => void;
}

interface PagePreview {
  image: string;
  title: string;
  description: string;
  site: string;
}

const TARGET_LABELS: Record<ImageTarget, string> = {
  image_url: "cover",
  thumbnail_url: "thumbnail",
  ui_image_url: "UI screenshot",
};

const actionButtonClass =
  "rounded-lg bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900";

const buildMshotsUrl = (pageUrl: string) =>
  `https://s.wordpress.com/mshots/v1/${encodeURIComponent(pageUrl)}?w=1280&h=800`;

const parsePageUrl = (value: string): URL | null => {
  const trimmed = value.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    return parsed;
  } catch {
    return null;
  }
};

const extensionFor = (mimeType: string) => {
  const subtype = mimeType.split("/")[1] || "png";
  return subtype.replace("jpeg", "jpg").replace(/[^a-z0-9]/gi, "") || "png";
};

const UrlPreviewCapture: React.FC<UrlPreviewCaptureProps> = ({ liveUrl, onUse }) => {
  const { toast } = useToast();
  const [inputValue, setInputValue] = useState(liveUrl);
  const [hasTyped, setHasTyped] = useState(false);
  const [isFetching, setIsFetching] = useState(false);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<PagePreview | null>(null);
  const [previewPageUrl, setPreviewPageUrl] = useState("");
  const [shotBust, setShotBust] = useState(0);
  const [shotFailed, setShotFailed] = useState(false);
  const [pendingTarget, setPendingTarget] = useState<ImageTarget | null>(null);
  const uploadedRef = useRef<{ sourceUrl: string; uploadedUrl: string } | null>(null);

  useEffect(() => {
    if (!hasTyped) {
      setInputValue(liveUrl);
    }
  }, [liveUrl, hasTyped]);

  const isScreenshotMode = Boolean(preview && previewPageUrl && !preview.image);
  const shotServiceUrl = isScreenshotMode ? buildMshotsUrl(previewPageUrl) : "";
  const shotSrc = shotServiceUrl ? `${shotServiceUrl}&r=${shotBust}` : "";

  const handleInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setHasTyped(true);
    setInputValue(event.target.value);
    setError("");
  };

  const handleFetch = async () => {
    const parsed = parsePageUrl(inputValue);
    if (!parsed) {
      const message = inputValue.trim()
        ? "Enter a valid page URL starting with http:// or https://"
        : "Enter the page URL first.";
      setError(message);
      toast({ title: "Check the URL", description: message, variant: "error" });
      return;
    }

    setIsFetching(true);
    setError("");
    try {
      const response = await fetch(`/api/og-preview?url=${encodeURIComponent(parsed.toString())}`);
      const payload = (await response.json()) as Partial<PagePreview> & { error?: string };
      if (!response.ok) {
        const message = payload.error || "Could not fetch a preview for that page.";
        setError(message);
        toast({ title: "Preview failed", description: message, variant: "error" });
        return;
      }
      setPreview({
        image: payload.image || "",
        title: payload.title || "",
        description: payload.description || "",
        site: payload.site || "",
      });
      setPreviewPageUrl(parsed.toString());
      setShotFailed(false);
      setShotBust(Date.now());
      uploadedRef.current = null;
    } catch {
      const message = "Could not fetch a preview for that page.";
      setError(message);
      toast({ title: "Preview failed", description: message, variant: "error" });
    } finally {
      setIsFetching(false);
    }
  };

  const handleUse = async (target: ImageTarget) => {
    if (!preview) return;

    if (preview.image) {
      onUse(preview.image, target);
      toast({
        title: "Preview image applied",
        description: `Added to the ${TARGET_LABELS[target]} field.`,
        variant: "success",
      });
      return;
    }

    // Screenshot fallback: try to store a copy, otherwise link the service URL.
    if (uploadedRef.current?.sourceUrl === shotServiceUrl) {
      onUse(uploadedRef.current.uploadedUrl, target);
      toast({
        title: "Screenshot applied",
        description: `Added to the ${TARGET_LABELS[target]} field.`,
        variant: "success",
      });
      return;
    }

    setPendingTarget(target);
    try {
      let linkedFromService = false;
      let uploadedUrl = "";
      try {
        const response = await fetch(shotServiceUrl);
        const blob = await response.blob();
        if (!blob.type.startsWith("image/")) {
          linkedFromService = true;
        } else {
          const file = new File([blob], `page-screenshot-${Date.now()}.${extensionFor(blob.type)}`, {
            type: blob.type,
          });
          const uploaded = await adminApi.uploadMediaAsset(file, {
            title: file.name,
            folder: "projects",
          });
          uploadedUrl = uploaded.url;
        }
      } catch {
        linkedFromService = true;
      }

      if (linkedFromService || !uploadedUrl) {
        onUse(shotServiceUrl, target);
        toast({
          title: "Screenshot linked",
          description:
            "The image is linked from the screenshot service rather than stored in the media library.",
          variant: "info",
        });
        return;
      }

      uploadedRef.current = { sourceUrl: shotServiceUrl, uploadedUrl };
      onUse(uploadedUrl, target);
      toast({
        title: "Screenshot applied",
        description: `Copied to the media library and added to the ${TARGET_LABELS[target]} field.`,
        variant: "success",
      });
    } catch {
      onUse(shotServiceUrl, target);
      toast({
        title: "Screenshot linked",
        description:
          "The image is linked from the screenshot service rather than stored in the media library.",
        variant: "info",
      });
    } finally {
      setPendingTarget(null);
    }
  };

  const handleRefreshShot = () => {
    setShotFailed(false);
    setShotBust(Date.now());
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
      <div className="mb-1.5 flex items-center gap-2">
        <Camera className="h-4 w-4 text-slate-400" aria-hidden />
        <p className="text-sm font-medium text-slate-700">Capture from page URL</p>
      </div>

      <AdminField
        id="url-preview-capture-url"
        label="Page URL"
        optional
        hint="Fetch the page's social preview image, or a screenshot when the page has none."
      >
        {({ id }) => (
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              id={id}
              type="text"
              value={inputValue}
              onChange={handleInputChange}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  void handleFetch();
                }
              }}
              placeholder="https://example.com"
              className={inputClass}
              autoComplete="off"
              spellCheck={false}
              disabled={isFetching}
            />
            <Button
              type="button"
              variant="outline"
              size="default"
              className={`${actionButtonClass} sm:w-36`}
              onClick={() => {
                void handleFetch();
              }}
              disabled={isFetching}
            >
              {isFetching ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Fetching...
                </>
              ) : (
                <>
                  <Search className="h-4 w-4" />
                  Fetch preview
                </>
              )}
            </Button>
          </div>
        )}
      </AdminField>

      {error ? (
        <p role="alert" className="mt-1 text-xs font-medium text-rose-600">
          {error}
        </p>
      ) : null}

      {preview ? (
        <div className="mt-3 space-y-3">
          {preview.image ? (
            <div className="relative aspect-video w-full overflow-hidden rounded-lg border border-slate-200 bg-white">
              <Image
                src={preview.image}
                alt={preview.title || "Page preview image"}
                fill
                unoptimized
                sizes="(max-width: 768px) 100vw, 640px"
                className="object-cover"
              />
            </div>
          ) : (
            <div className="space-y-2">
              <div className="relative aspect-video w-full overflow-hidden rounded-lg border border-slate-200 bg-white">
                {shotFailed ? (
                  <div className="flex h-full w-full items-center justify-center p-4 text-center text-xs text-slate-500">
                    The screenshot service did not respond. Try Refresh again in a moment.
                  </div>
                ) : (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={shotSrc}
                    alt="Screenshot of the page"
                    className="h-full w-full object-cover"
                    onError={() => setShotFailed(true)}
                  />
                )}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-slate-500">
                  Preparing a screenshot of the page. This can take up to a minute.
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className={actionButtonClass}
                  onClick={handleRefreshShot}
                >
                  <RefreshCw className="h-4 w-4" />
                  Refresh
                </Button>
              </div>
              <p className="text-xs text-slate-400">Screenshot by WordPress mShots</p>
            </div>
          )}

          <div>
            {preview.title ? (
              <p className="text-xs font-semibold text-slate-700">{preview.title}</p>
            ) : null}
            {preview.description ? (
              <p className="mt-1 line-clamp-2 text-xs text-slate-500">{preview.description}</p>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className={actionButtonClass}
              onClick={() => {
                void handleUse("image_url");
              }}
              disabled={pendingTarget !== null}
            >
              {pendingTarget === "image_url" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : null}
              Use as cover
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className={actionButtonClass}
              onClick={() => {
                void handleUse("thumbnail_url");
              }}
              disabled={pendingTarget !== null}
            >
              {pendingTarget === "thumbnail_url" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : null}
              Use as thumbnail
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className={actionButtonClass}
              onClick={() => {
                void handleUse("ui_image_url");
              }}
              disabled={pendingTarget !== null}
            >
              {pendingTarget === "ui_image_url" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : null}
              Use as UI screenshot
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
};

export default UrlPreviewCapture;
