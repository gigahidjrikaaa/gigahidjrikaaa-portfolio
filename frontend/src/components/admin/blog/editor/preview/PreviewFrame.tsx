"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";
import type { EditorFieldId } from "../editorStore";

export interface HoverTarget {
  field: EditorFieldId;
  /** Box in the main window's coordinates, already scaled. */
  left: number;
  top: number;
  width: number;
  height: number;
}

interface PreviewFrameProps {
  /** Logical viewport width of the fake page in CSS pixels. */
  width: number;
  /**
   * Selector of the one element to fill the pane, instead of the whole page
   * width. A card is a fraction of the page, and fitting the page would shrink
   * it too far to read. The page still lays out at `width`.
   */
  focusSelector?: string;
  children: React.ReactNode;
  onPick: (field: EditorFieldId) => void;
  onHover: (target: HoverTarget | null) => void;
}

/** Room around the zoomed-to element, so its shadow and outline are not cut off. */
const FOCUS_PADDING = 8;

const FRAME_CSS = `
  [data-preview-field] { cursor: pointer; }
  .is-preview-target { outline: 2px solid #0a0a0a; outline-offset: 3px; border-radius: 4px; }
`;

/**
 * Renders the preview inside an iframe. That is the only way a width toggle
 * can be honest: media queries answer to the iframe's viewport, so "Mobile"
 * really gives the mobile layout instead of a squeezed desktop one. The site's
 * stylesheets are copied in, so the public components look exactly as they do
 * on the page.
 */
const PreviewFrame = ({ width, focusSelector, children, onPick, onHover }: PreviewFrameProps) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const hoveredRef = useRef<HTMLElement | null>(null);
  const scaleRef = useRef(1);
  const onPickRef = useRef(onPick);
  onPickRef.current = onPick;
  const onHoverRef = useRef(onHover);
  onHoverRef.current = onHover;

  const [frameDoc, setFrameDoc] = useState<Document | null>(null);
  const [stylesReady, setStylesReady] = useState(false);
  const [hostWidth, setHostWidth] = useState(0);
  const [contentHeight, setContentHeight] = useState(480);
  /** Box of the zoomed-to element in the frame's own pixels; null when showing the page width. */
  const [focus, setFocus] = useState<{ left: number; top: number; width: number; height: number } | null>(null);

  const shownWidth = focus ? focus.width : width;
  const scale = hostWidth > 0 ? Math.min(1, hostWidth / shownWidth) : 1;
  scaleRef.current = scale;

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const measure = () => setHostWidth(host.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(host);
    return () => observer.disconnect();
  }, []);

  // Create the document and mirror the page's styles into it.
  useEffect(() => {
    const iframe = iframeRef.current;
    const doc = iframe?.contentDocument;
    if (!iframe || !doc) return;

    doc.open();
    doc.write("<!doctype html><html><head></head><body></body></html>");
    doc.close();

    const sourceRoot = document.documentElement;
    // next/font puts the font variables and classes on <html>.
    doc.documentElement.style.cssText = sourceRoot.style.cssText;
    doc.documentElement.setAttribute("class", sourceRoot.className);
    doc.documentElement.setAttribute("lang", sourceRoot.lang || "en");
    doc.body.style.margin = "0";
    doc.body.style.minHeight = "100%";
    doc.body.style.backgroundColor = "#ffffff";

    const frameStyle = doc.createElement("style");
    frameStyle.textContent = FRAME_CSS;
    doc.head.appendChild(frameStyle);

    let cancelled = false;
    let pending = 0;
    const settled = () => {
      pending -= 1;
      if (!cancelled && pending <= 0) setStylesReady(true);
    };

    const addStyleNode = (node: Node) => {
      if (node instanceof HTMLLinkElement) {
        if (node.rel !== "stylesheet" || !node.href) return;
        if (doc.head.querySelector(`link[href="${node.href}"]`)) return;
        const link = doc.createElement("link");
        link.rel = "stylesheet";
        link.href = node.href;
        pending += 1;
        link.addEventListener("load", settled);
        link.addEventListener("error", settled);
        doc.head.appendChild(link);
      } else if (node instanceof HTMLStyleElement) {
        const style = doc.createElement("style");
        style.textContent = node.textContent;
        const precedence = node.getAttribute("data-precedence");
        if (precedence) style.setAttribute("data-precedence", precedence);
        doc.head.appendChild(style);
      }
    };

    Array.from(document.querySelectorAll("link, style")).forEach(addStyleNode);
    if (pending === 0) setStylesReady(true);

    // Styles that load later (a lazily loaded route chunk, a hot reload) follow along.
    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) mutation.addedNodes.forEach(addStyleNode);
    });
    observer.observe(document.head, { childList: true });

    setFrameDoc(doc);
    return () => {
      cancelled = true;
      observer.disconnect();
      setFrameDoc(null);
      setStylesReady(false);
    };
  }, []);

  // The iframe is as tall as its content; the pane around it does the scrolling.
  useEffect(() => {
    if (!frameDoc) return;
    const measure = () => {
      const tallest = Math.max(
        frameDoc.body.scrollHeight,
        frameDoc.body.offsetHeight,
        frameDoc.documentElement.scrollHeight
      );
      setContentHeight(Math.max(240, tallest));

      const element = focusSelector ? frameDoc.querySelector<HTMLElement>(focusSelector) : null;
      if (!element) {
        setFocus(null);
        return;
      }
      const box = element.getBoundingClientRect();
      const left = Math.max(0, box.left - FOCUS_PADDING);
      const top = Math.max(0, box.top - FOCUS_PADDING);
      setFocus({
        left,
        top,
        width: Math.min(width, box.right + FOCUS_PADDING) - left,
        // Only the room that is actually there above the element is won back below it.
        height: box.height + FOCUS_PADDING + (box.top - top),
      });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(frameDoc.body);
    observer.observe(frameDoc.documentElement);
    return () => observer.disconnect();
  }, [frameDoc, stylesReady, children, focusSelector, width]);

  // Click-to-edit: the nearest element marked with a preview field jumps to its input.
  useEffect(() => {
    if (!frameDoc) return;
    const fieldElement = (event: Event) => {
      const element = event.target as Element | null;
      return element?.closest?.<HTMLElement>("[data-preview-field]") ?? null;
    };
    const toTarget = (element: HTMLElement): HoverTarget => {
      const frameBox = iframeRef.current?.getBoundingClientRect();
      const box = element.getBoundingClientRect();
      return {
        field: element.dataset.previewField as EditorFieldId,
        left: (frameBox?.left ?? 0) + box.left * scaleRef.current,
        top: (frameBox?.top ?? 0) + box.top * scaleRef.current,
        width: box.width * scaleRef.current,
        height: box.height * scaleRef.current,
      };
    };
    const clearHover = () => {
      hoveredRef.current?.classList.remove("is-preview-target");
      hoveredRef.current = null;
      onHoverRef.current(null);
    };
    const onPointerOver = (event: Event) => {
      const element = fieldElement(event);
      if (element === hoveredRef.current) return;
      hoveredRef.current?.classList.remove("is-preview-target");
      hoveredRef.current = element;
      element?.classList.add("is-preview-target");
      onHoverRef.current(element ? toTarget(element) : null);
    };
    const onPointerOut = (event: Event) => {
      const element = fieldElement(event);
      // Moving between a field and something inside it is not leaving it.
      if (element && element.contains((event as MouseEvent).relatedTarget as Node | null)) return;
      if (!element) return;
      clearHover();
    };
    const onClick = (event: Event) => {
      const element = fieldElement(event);
      if (!element) return;
      event.preventDefault();
      event.stopPropagation();
      onPickRef.current(element.dataset.previewField as EditorFieldId);
    };

    frameDoc.addEventListener("pointerover", onPointerOver);
    frameDoc.addEventListener("pointerout", onPointerOut);
    frameDoc.addEventListener("click", onClick, true);
    return () => {
      frameDoc.removeEventListener("pointerover", onPointerOver);
      frameDoc.removeEventListener("pointerout", onPointerOut);
      frameDoc.removeEventListener("click", onClick, true);
    };
  }, [frameDoc]);

  const prepared = stylesReady && (!focusSelector || focus !== null);

  return (
    <div ref={hostRef} className="w-full">
      <div
        className={cn(
          "relative mx-auto overflow-hidden bg-white shadow-[0_0_0_1px_rgba(15,23,42,0.14)]",
          scale < 1 && "origin-top-left"
        )}
        style={{ width: shownWidth * scale, height: (focus ? focus.height : contentHeight) * scale }}
      >
        <iframe
          ref={iframeRef}
          title="Post preview"
          style={{
            // When zoomed to one element, the page is shifted so that element sits at the top left.
            position: focus ? "absolute" : "relative",
            left: focus ? -focus.left * scale : undefined,
            top: focus ? -focus.top * scale : undefined,
            width,
            height: contentHeight,
            border: 0,
            display: "block",
            transformOrigin: "top left",
            transform: scale < 1 ? `scale(${scale})` : undefined,
          }}
        />
        {frameDoc ? createPortal(children, frameDoc.body) : null}
        {prepared ? null : (
          <div className="absolute inset-0 flex items-center justify-center bg-white text-xs text-slate-500">
            Preparing preview...
          </div>
        )}
      </div>
    </div>
  );
};

export default PreviewFrame;
