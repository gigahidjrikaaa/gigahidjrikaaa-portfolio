"use client";

import { useEffect, useState, type RefObject } from "react";
import { cn } from "@/lib/utils";
import type { EditorSectionId } from "./editorStore";

export const editorSections: { id: EditorSectionId; label: string }[] = [
  { id: "content", label: "Content" },
  { id: "publishing", label: "Publishing" },
  { id: "seo", label: "SEO and sharing" },
];

const sectionElement = (container: HTMLElement, id: EditorSectionId) =>
  container.querySelector<HTMLElement>(`[data-section-id="${id}"]`);

/** Which section is being read, and a way to scroll to any of them. */
const useSectionNav = (scrollContainerRef: RefObject<HTMLFormElement | null>) => {
  const [active, setActive] = useState<EditorSectionId>("content");

  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;

    let frame = 0;
    const update = () => {
      frame = 0;
      // The section whose heading has passed just under the header wins.
      const threshold = container.getBoundingClientRect().top + 96;
      let current: EditorSectionId = editorSections[0].id;
      for (const section of editorSections) {
        const element = sectionElement(container, section.id);
        if (element && element.getBoundingClientRect().top <= threshold) current = section.id;
      }
      setActive(current);
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };

    container.addEventListener("scroll", onScroll, { passive: true });
    update();
    return () => {
      container.removeEventListener("scroll", onScroll);
      window.cancelAnimationFrame(frame);
    };
  }, [scrollContainerRef]);

  const goTo = (id: EditorSectionId) => {
    const container = scrollContainerRef.current;
    const element = container && sectionElement(container, id);
    if (!container || !element) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    container.scrollTo({ top: element.offsetTop - 12, behavior: reduceMotion ? "auto" : "smooth" });
  };

  return { active, goTo };
};

const sectionItemClass = (isActive: boolean) =>
  cn(
    "flex items-center gap-2 rounded-md text-sm font-medium transition",
    isActive
      ? "bg-white text-slate-900 shadow-sm ring-1 ring-slate-200"
      : "text-slate-600 hover:bg-white/70 hover:text-slate-900"
  );

interface EditorNavProps {
  scrollContainerRef: RefObject<HTMLFormElement | null>;
}

/** Vertical list in the left pane (wide screens). */
const EditorNav = ({ scrollContainerRef }: EditorNavProps) => {
  const { active, goTo } = useSectionNav(scrollContainerRef);

  return (
    <nav aria-label="Editor sections" className="space-y-0.5">
      {editorSections.map((section, index) => (
        <button
          key={section.id}
          type="button"
          onClick={() => goTo(section.id)}
          aria-current={active === section.id ? "location" : undefined}
          className={cn("w-full px-2.5 py-2 text-left", sectionItemClass(active === section.id))}
        >
          <span aria-hidden className="text-[10px] font-semibold tabular-nums text-slate-400">
            0{index + 1}
          </span>
          {section.label}
        </button>
      ))}
    </nav>
  );
};

/** Horizontal chips pinned above the form where there is no room for the pane. */
const SectionChips = ({ scrollContainerRef }: EditorNavProps) => {
  const { active, goTo } = useSectionNav(scrollContainerRef);

  return (
    <nav aria-label="Editor sections" className="flex gap-1 overflow-x-auto">
      {editorSections.map((section) => (
        <button
          key={section.id}
          type="button"
          onClick={() => goTo(section.id)}
          aria-current={active === section.id ? "location" : undefined}
          className={cn(
            "shrink-0 rounded-full px-3 py-1.5 text-xs",
            active === section.id
              ? "bg-slate-900 font-semibold text-white"
              : "border border-slate-200 bg-white font-medium text-slate-600 hover:text-slate-900"
          )}
        >
          {section.label}
        </button>
      ))}
    </nav>
  );
};

export default EditorNav;
export { SectionChips };
