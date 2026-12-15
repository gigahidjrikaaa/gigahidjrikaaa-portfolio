"use client";

import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, ChevronLeft, ChevronRight } from "lucide-react";
import Image from "next/image";
import { apiService, StoryResponse } from "@/services/api";
import { useApiData } from "@/hooks/useApiData";
import { EASE_OUT } from "@/lib/motion";
import { decodeEntities, isRenderableImage } from "@/lib/text";
import SectionBackdrop from "@/components/SectionBackdrop";

// Duration each story auto-advances (ms)
const STORY_DURATION = 5000;

// ---------------------------------------------------------------------------
// Story tile — quiet media thumbnail, no ring or card chrome
// ---------------------------------------------------------------------------
interface StoryTileProps {
  story: StoryResponse;
  onClick: () => void;
}

const StoryTile = ({ story, onClick }: StoryTileProps) => {
  const title = decodeEntities(story.title);
  const hasImage = isRenderableImage(story.thumbnail_url) || isRenderableImage(story.image_url);

  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex-shrink-0 text-left"
      aria-label={title || "View story"}
    >
      {hasImage ? (
        <span className="relative block h-32 w-32 overflow-hidden rounded-2xl bg-zinc-100">
          <Image
            src={story.thumbnail_url || story.image_url}
            alt={title || "Story"}
            fill
            sizes="128px"
            className="object-cover"
          />
        </span>
      ) : (
        <span className="flex h-32 w-32 items-center rounded-2xl bg-zinc-100 px-3 text-sm font-medium text-zinc-500">
          {title || "Story"}
        </span>
      )}

      <span className="mt-2 block w-32 truncate text-xs font-medium text-zinc-600">
        {title || "Moment"}
      </span>
    </button>
  );
};

// ---------------------------------------------------------------------------
// Story modal with top progress bars
// ---------------------------------------------------------------------------
interface StoryModalProps {
  stories: StoryResponse[];
  startIndex: number;
  onClose: () => void;
}

const StoryModal = ({ stories, startIndex, onClose }: StoryModalProps) => {
  const [currentIndex, setCurrentIndex] = useState(startIndex);
  const [progress, setProgress] = useState(0);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const story = stories[currentIndex];

  const goTo = (index: number) => {
    if (index < 0 || index >= stories.length) {
      onClose();
      return;
    }
    setCurrentIndex(index);
    setProgress(0);
  };

  // Auto advance
  useEffect(() => {
    setProgress(0);
    const start = Date.now();
    intervalRef.current = setInterval(() => {
      const elapsed = Date.now() - start;
      const pct = Math.min((elapsed / STORY_DURATION) * 100, 100);
      setProgress(pct);
      if (pct >= 100) {
        clearInterval(intervalRef.current!);
        goTo(currentIndex + 1);
      }
    }, 50);
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentIndex]);

  // Keyboard navigation
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft") goTo(currentIndex - 1);
      if (e.key === "ArrowRight") goTo(currentIndex + 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentIndex]);

  if (!story) return null;

  const hasImage = isRenderableImage(story.image_url);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/95"
    >
      {/* Close */}
      <button
        onClick={onClose}
        className="absolute right-5 top-5 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur-sm transition hover:bg-white/20"
        aria-label="Close"
      >
        <X className="h-5 w-5" aria-hidden />
      </button>

      {/* Prev / Next tap zones */}
      <button
        onClick={() => goTo(currentIndex - 1)}
        className="absolute left-4 top-1/2 z-10 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur-sm transition hover:bg-white/20"
        aria-label="Previous story"
      >
        <ChevronLeft className="h-6 w-6" aria-hidden />
      </button>
      <button
        onClick={() => goTo(currentIndex + 1)}
        className="absolute right-4 top-1/2 z-10 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur-sm transition hover:bg-white/20"
        aria-label="Next story"
      >
        <ChevronRight className="h-6 w-6" aria-hidden />
      </button>

      {/* Media viewer */}
      <motion.div
        key={currentIndex}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.22 }}
        className="relative mx-4 w-full max-w-sm overflow-hidden rounded-2xl bg-zinc-900"
        style={{ maxHeight: "85vh", aspectRatio: "9/16" }}
      >
        {/* Progress bars */}
        <div className="absolute left-0 right-0 top-3 z-20 flex gap-1 px-4">
          {stories.map((_, i) => (
            <div key={i} className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/25">
              {i < currentIndex && (
                <div className="h-full w-full rounded-full bg-white" />
              )}
              {i === currentIndex && (
                <div
                  className="h-full rounded-full bg-white transition-none"
                  style={{ width: `${progress}%` }}
                />
              )}
            </div>
          ))}
        </div>

        {/* Image */}
        {hasImage ? (
          <Image
            src={story.image_url}
            alt={decodeEntities(story.title) || "Story"}
            fill
            sizes="(max-width: 640px) 100vw, 400px"
            className="object-cover"
            priority
          />
        ) : null}

        {/* Legibility overlay (only when the image is shown) */}
        {hasImage ? (
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-black/30" />
        ) : null}

        {/* Content */}
        <div className="absolute bottom-0 left-0 right-0 p-6">
          {story.is_featured && (
            <p className="mb-2 text-sm font-medium text-white/80">Featured</p>
          )}
          {story.title && (
            <h3 className="mb-1 text-xl font-bold leading-snug text-white">
              {decodeEntities(story.title)}
            </h3>
          )}
          {story.caption && (
            <p className="text-sm leading-relaxed text-white/80">
              {decodeEntities(story.caption)}
            </p>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
};

// ---------------------------------------------------------------------------
// Main section
// ---------------------------------------------------------------------------
const Stories = () => {
  // Optional behind-the-scenes content: stays collapsed while loading or on
  // error so the page never shows an empty section shell.
  const { data: storiesData, loading } = useApiData<StoryResponse[]>(() => apiService.getStories());
  const stories = storiesData ?? [];
  const [modalStartIndex, setModalStartIndex] = useState<number | null>(null);

  if (loading || stories.length === 0) return null;

  return (
    <section id="stories" className="relative overflow-clip bg-zinc-50 py-24 md:py-32">
      <SectionBackdrop variant="stripes" />
      <div className="container relative z-10 mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5, ease: EASE_OUT }}
          className="mb-12 max-w-2xl"
        >
          <h2 className="text-3xl md:text-5xl font-semibold tracking-tight text-zinc-900">
            Stories
          </h2>
          <p className="mt-4 max-w-[60ch] text-zinc-600 leading-relaxed">
            A glimpse into my workspace, late-night builds, and the people who make
            the journey worth it.
          </p>
        </motion.div>

        {/* Quiet media strip; the list mounts after the fetch resolves, so it
            carries its own scroll reveal instead of relying on the header's. */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5, ease: EASE_OUT }}
          className="flex gap-5 overflow-x-auto pb-2"
        >
          {stories.map((story, index) => (
            <StoryTile
              key={story.id}
              story={story}
              onClick={() => setModalStartIndex(index)}
            />
          ))}
        </motion.div>
      </div>

      {/* Fullscreen modal */}
      <AnimatePresence>
        {modalStartIndex !== null && (
          <StoryModal
            stories={stories}
            startIndex={modalStartIndex}
            onClose={() => setModalStartIndex(null)}
          />
        )}
      </AnimatePresence>
    </section>
  );
};

export default Stories;
