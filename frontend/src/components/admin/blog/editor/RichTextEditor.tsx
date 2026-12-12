"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import { EditorContent, Node, mergeAttributes, useEditor, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import ImageExtension from "@tiptap/extension-image";
import Placeholder from "@tiptap/extension-placeholder";
import { useFormContext } from "react-hook-form";
import {
  Bold,
  Code,
  CodeXml,
  Heading2,
  Heading3,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListOrdered,
  Loader2,
  Minus,
  Quote,
  Redo2,
  Strikethrough,
  TextQuote,
  Type,
  Underline,
  Undo2,
  Unlink,
  Youtube,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import Tooltip from "@/components/ui/tooltip";
import { useToast } from "@/components/ui/toast";
import { countWords, estimateReadingTime, stripHtml } from "@/lib/blogContent";
import EditorDialog from "./EditorDialog";
import { errorMessage, uploadBlogImage } from "./uploadBlogImage";
import { useEditorStore } from "./editorStore";

const YOUTUBE_ALLOW =
  "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture";

/** The keymap, as [binding, name], for tooltips and the Shortcuts reference. */
const SHORTCUTS: [string, string][] = [
  ["Mod+B", "Bold"],
  ["Mod+I", "Italic"],
  ["Mod+U", "Underline"],
  ["Mod+Shift+X", "Strikethrough"],
  ["Mod+E", "Inline code"],
  ["Mod+Alt+2", "Heading 2"],
  ["Mod+Shift+8", "Bullet list"],
  ["Mod+Shift+7", "Numbered list"],
  ["Mod+Shift+B", "Quote"],
  ["Mod+Alt+C", "Code block"],
  ["Mod+Z", "Undo"],
  ["Mod+Shift+Z", "Redo"],
  ["Mod+S", "Save"],
  ["Mod+Shift+P", "Preview"],
  ["Esc", "Close"],
];

/** Shortcut labels written the way the current platform writes them. */
const isApple =
  typeof navigator !== "undefined" && /mac|iphone|ipad/i.test(navigator.platform || navigator.userAgent || "");
const prettyShortcut = (shortcut: string) =>
  isApple
    ? shortcut.replace(/Mod/g, "⌘").replace(/Alt/g, "⌥").replace(/Shift/g, "⇧")
    : shortcut.replace(/Mod/g, "Ctrl").replace(/Alt/g, "Alt").replace(/Shift/g, "Shift");

/**
 * YouTube embeds need a node of their own: without one the editor's schema
 * has nowhere to put an <iframe>, so inserting one silently did nothing.
 * The output matches exactly what the backend sanitizer keeps.
 */
const YoutubeEmbed = Node.create({
  name: "youtube",
  group: "block",
  atom: true,
  draggable: true,

  addAttributes() {
    return {
      src: { default: null },
      width: { default: 640 },
      height: { default: 360 },
    };
  },

  parseHTML() {
    return [{ tag: "iframe[src]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "iframe",
      mergeAttributes(HTMLAttributes, {
        title: "YouTube video",
        frameborder: "0",
        allow: YOUTUBE_ALLOW,
        allowfullscreen: "",
      }),
    ];
  },
});

const YOUTUBE_ID = /^[a-zA-Z0-9_-]{11}$/;

/** Accepts any of the URL shapes YouTube hands out, or a bare video id. */
export function parseYoutubeId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return YOUTUBE_ID.test(trimmed) ? trimmed : null;
  }

  const host = url.hostname.replace(/^(www|m|music)\./, "");
  if (host === "youtu.be") {
    const id = url.pathname.split("/").filter(Boolean)[0] ?? "";
    return YOUTUBE_ID.test(id) ? id : null;
  }
  if (host === "youtube.com" || host === "youtube-nocookie.com") {
    const fromQuery = url.searchParams.get("v");
    if (fromQuery && YOUTUBE_ID.test(fromQuery)) return fromQuery;
    const [section, id] = url.pathname.split("/").filter(Boolean);
    if (["embed", "shorts", "live"].includes(section ?? "") && YOUTUBE_ID.test(id ?? "")) {
      return id ?? null;
    }
  }
  return null;
}

const escapeHtml = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

type ToolbarState = {
  paragraph: boolean;
  heading2: boolean;
  heading3: boolean;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strike: boolean;
  code: boolean;
  bulletList: boolean;
  orderedList: boolean;
  blockquote: boolean;
  link: boolean;
  canUndo: boolean;
  canRedo: boolean;
};

const TOOLBAR_OFF: ToolbarState = {
  paragraph: false,
  heading2: false,
  heading3: false,
  bold: false,
  italic: false,
  underline: false,
  strike: false,
  code: false,
  bulletList: false,
  orderedList: false,
  blockquote: false,
  link: false,
  canUndo: false,
  canRedo: false,
};

const readToolbarState = (editor: Editor): ToolbarState => ({
  paragraph: editor.isActive("paragraph"),
  heading2: editor.isActive("heading", { level: 2 }),
  heading3: editor.isActive("heading", { level: 3 }),
  bold: editor.isActive("bold"),
  italic: editor.isActive("italic"),
  underline: editor.isActive("underline"),
  strike: editor.isActive("strike"),
  code: editor.isActive("code"),
  bulletList: editor.isActive("bulletList"),
  orderedList: editor.isActive("orderedList"),
  blockquote: editor.isActive("blockquote"),
  link: editor.isActive("link"),
  canUndo: editor.can().undo(),
  canRedo: editor.can().redo(),
});

type Chain = ReturnType<Editor["chain"]>;

interface ToolbarButtonProps {
  label: string;
  /** What the keymap binds, e.g. "Mod+B". Shown in the tooltip. */
  shortcut?: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}

const ToolbarButton = ({ label, shortcut, active = false, disabled = false, onClick, children }: ToolbarButtonProps) => {
  const fullLabel = shortcut ? `${label} (${prettyShortcut(shortcut)})` : label;
  return (
    <Tooltip content={fullLabel}>
      <button
        type="button"
        aria-label={fullLabel}
        aria-pressed={active}
        disabled={disabled}
        onClick={onClick}
        className="flex h-8 w-8 items-center justify-center rounded-md text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 aria-pressed:bg-slate-900 aria-pressed:text-white disabled:pointer-events-none disabled:opacity-35 [&_svg]:h-4 [&_svg]:w-4"
      >
        {children}
      </button>
    </Tooltip>
  );
};

const ToolbarDivider = () => <span aria-hidden className="mx-1 h-5 w-px shrink-0 bg-slate-200" />;

/** Cancel plus the form's submit button, so Enter in a field still applies. */
const DialogActions = ({ onCancel, applyLabel = "Apply" }: {
  onCancel: () => void;
  applyLabel?: string;
}) => (
  <div className="mt-4 flex justify-end gap-2">
    <Button type="button" variant="outline" size="sm" onClick={onCancel}>
      Cancel
    </Button>
    <Button type="submit" size="sm">
      {applyLabel}
    </Button>
  </div>
);

interface RichTextEditorProps {
  /** The document as loaded or restored. Changing it replaces the editor content. */
  loadedContent: string;
}

const RichTextEditor = ({ loadedContent }: RichTextEditorProps) => {
  const { setValue, formState } = useFormContext();
  const { toast } = useToast();
  const addPendingUpload = useEditorStore((state) => state.addPendingUpload);
  const [toolbar, setToolbar] = useState<ToolbarState>(TOOLBAR_OFF);
  const [wordCount, setWordCount] = useState(() => countWords(stripHtml(loadedContent)));
  const [readMinutes, setReadMinutes] = useState(() => estimateReadingTime(loadedContent));
  const [uploadingInline, setUploadingInline] = useState(false);
  const [linkDialog, setLinkDialog] = useState({ open: false, href: "", text: "", isNew: true });
  const [youtubeDialog, setYoutubeDialog] = useState({ open: false, url: "" });
  const [imageDialog, setImageDialog] = useState({ open: false, src: "", alt: "" });
  const [captionDialog, setCaptionDialog] = useState({ open: false, text: "" });
  const initialContent = useRef(loadedContent);

  // The editor instance outlives renders, so its callbacks must read the
  // latest form state through a ref rather than a stale closure.
  const latest = useRef({ validateContent: false });
  latest.current.validateContent = Boolean(formState.errors.content);

  const syncContent = (html: string, shouldValidate: boolean) => {
    setValue("content", html, { shouldValidate, shouldDirty: true });
    setWordCount(countWords(stripHtml(html)));
    setReadMinutes(estimateReadingTime(html));
  };

  const insertUploadedImage = async (file: File) => {
    setUploadingInline(true);
    addPendingUpload(1);
    try {
      const uploaded = await uploadBlogImage(file);
      editor?.chain().focus().setImage({ src: uploaded.url, alt: "" }).run();
    } catch (err) {
      toast({
        title: "Image upload failed",
        description: errorMessage(err, "Could not insert the image."),
        variant: "error",
      });
    } finally {
      setUploadingInline(false);
      addPendingUpload(-1);
    }
  };

  const editor = useEditor({
    // The editor only ever runs in the browser, so it is created after mount
    // instead of during the server render, where it cannot build a view.
    immediatelyRender: false,
    extensions: [
      // StarterKit already bundles underline, links, undo/redo and a trailing node.
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
        link: { openOnClick: false },
      }),
      ImageExtension,
      Placeholder.configure({ placeholder: "Write your post here..." }),
      YoutubeEmbed,
    ],
    content: initialContent.current,
    editorProps: {
      attributes: {
        class: "ProseMirror prose prose-lg article-body focus:outline-none",
        role: "textbox",
        "aria-multiline": "true",
        "aria-label": "Post body",
        "aria-describedby": "content-hint content-error",
      },
      handlePaste: (_view, event) => {
        const file = Array.from(event.clipboardData?.files ?? []).find((item) => item.type.startsWith("image/"));
        if (!file) return false;
        void insertUploadedImage(file);
        return true;
      },
      handleDrop: (_view, event, _slice, moved) => {
        if (moved) return false;
        const file = Array.from(event.dataTransfer?.files ?? []).find((item) => item.type.startsWith("image/"));
        if (!file) return false;
        void insertUploadedImage(file);
        return true;
      },
    },
    onUpdate: ({ editor: instance }) => {
      syncContent(instance.getHTML(), latest.current.validateContent);
      setToolbar(readToolbarState(instance));
    },
    onBlur: ({ editor: instance }) => syncContent(instance.getHTML(), true),
    onSelectionUpdate: ({ editor: instance }) => setToolbar(readToolbarState(instance)),
    onTransaction: ({ editor: instance }) => setToolbar(readToolbarState(instance)),
    onCreate: ({ editor: instance }) => setToolbar(readToolbarState(instance)),
  });

  useEffect(() => {
    if (!editor) return;
    editor.commands.setContent(loadedContent, { emitUpdate: false });
    setWordCount(countWords(stripHtml(loadedContent)));
  }, [editor, loadedContent]);

  const run = (command: (chain: Chain) => Chain) => {
    if (editor) command(editor.chain().focus()).run();
  };

  const openLinkDialog = () => {
    if (!editor) return;
    const { from, to } = editor.state.selection;
    const selectedText = editor.state.doc.textBetween(from, to, " ");
    const currentHref = String(editor.getAttributes("link").href ?? "");
    setLinkDialog({
      open: true,
      href: currentHref,
      text: currentHref ? selectedText : "",
      isNew: !currentHref,
    });
  };

  const applyLink = () => {
    if (!editor) return;
    const href = linkDialog.href.trim();
    if (!/^https?:\/\//i.test(href)) {
      toast({
        title: "Invalid link",
        description: "Links must start with http:// or https://. Other schemes are removed on save.",
        variant: "error",
      });
      return;
    }
    const { from, to } = editor.state.selection;
    const selected = editor.state.doc.textBetween(from, to, " ");
    const label = linkDialog.text.trim() || selected;
    if (!label) {
      toast({ title: "No link text", description: "Enter the words the link should show.", variant: "error" });
      return;
    }

    // Formatting the words already have, to give replacement words. A mark
    // that rules out links cannot come along: TipTap's inline code excludes
    // every other mark, and putting the two on one word is an error.
    const linkMark = editor.schema.marks.link;
    const refusesLinks = (mark: { type: { name: string; excludes: (other: typeof linkMark) => boolean } }) =>
      mark.type.name !== "link" && mark.type.excludes(linkMark);
    let kept: { type: string; attrs: Record<string, unknown> }[] | null = null;
    let losesFormatting = false;
    editor.state.doc.nodesBetween(from, to, (node) => {
      if (!node.isText) return;
      if (node.marks.some(refusesLinks)) losesFormatting = true;
      if (kept) return;
      kept = node.marks
        .filter((mark) => !refusesLinks(mark))
        .map((mark) => ({ type: mark.type.name, attrs: mark.attrs }));
    });

    if (label === selected && !losesFormatting) {
      // Linking the selected words keeps their formatting exactly as it is.
      editor.chain().focus().extendMarkRange("link").setLink({ href }).run();
    } else {
      editor
        .chain()
        .focus()
        .extendMarkRange("link")
        .insertContent({
          type: "text",
          text: label,
          marks: [...(kept ?? []), { type: "link", attrs: { href } }],
        })
        .run();
      if (losesFormatting) {
        toast({
          title: "Link added",
          description: "Inline code cannot be a link, so the words are no longer shown as code.",
          variant: "info",
        });
      }
    }
    setLinkDialog((state) => ({ ...state, open: false }));
  };

  const applyYoutube = () => {
    const id = parseYoutubeId(youtubeDialog.url);
    if (!id) {
      toast({
        title: "Not a YouTube link",
        description: "Paste a youtube.com or youtu.be video link.",
        variant: "error",
      });
      return;
    }
    editor
      ?.chain()
      .focus()
      .insertContent({ type: "youtube", attrs: { src: `https://www.youtube.com/embed/${id}` } })
      .run();
    setYoutubeDialog({ open: false, url: "" });
  };

  const applyImage = () => {
    const src = imageDialog.src.trim();
    if (!/^https?:\/\//i.test(src)) {
      toast({
        title: "Invalid image link",
        description: "The image URL must start with http:// or https://.",
        variant: "error",
      });
      return;
    }
    editor?.chain().focus().setImage({ src, alt: imageDialog.alt.trim() }).run();
    setImageDialog({ open: false, src: "", alt: "" });
  };

  const applyCaption = () => {
    const caption = captionDialog.text.trim();
    if (!caption || !editor) return;
    // Goes right after the block the cursor is in, so an image just above keeps its place.
    const { selection } = editor.state;
    const insertAt =
      "node" in selection
        ? selection.to
        : selection.$from.depth > 0
          ? selection.$from.after(1)
          : selection.$from.pos;
    editor.chain().focus().insertContentAt(insertAt, `<p><em>${escapeHtml(caption)}</em></p>`).run();
    setCaptionDialog({ open: false, text: "" });
  };

  return (
    <div>
      <div className="rounded-lg border border-slate-200 bg-white focus-within:border-slate-400">
        <div
          role="toolbar"
          aria-label="Text formatting"
          className="flex flex-wrap items-center gap-0.5 border-b border-slate-200 px-2 py-1.5"
        >
          <ToolbarButton
            label="Paragraph"
            shortcut="Mod+Alt+0"
            active={toolbar.paragraph}
            onClick={() => run((chain) => chain.setParagraph())}
          >
            <Type />
          </ToolbarButton>
          <ToolbarButton
            label="Heading 2"
            shortcut="Mod+Alt+2"
            active={toolbar.heading2}
            onClick={() => run((chain) => chain.toggleHeading({ level: 2 }))}
          >
            <Heading2 />
          </ToolbarButton>
          <ToolbarButton
            label="Heading 3"
            shortcut="Mod+Alt+3"
            active={toolbar.heading3}
            onClick={() => run((chain) => chain.toggleHeading({ level: 3 }))}
          >
            <Heading3 />
          </ToolbarButton>
          <ToolbarDivider />
          <ToolbarButton label="Bold" shortcut="Mod+B" active={toolbar.bold} onClick={() => run((chain) => chain.toggleBold())}>
            <Bold />
          </ToolbarButton>
          <ToolbarButton label="Italic" shortcut="Mod+I" active={toolbar.italic} onClick={() => run((chain) => chain.toggleItalic())}>
            <Italic />
          </ToolbarButton>
          <ToolbarButton
            label="Underline"
            shortcut="Mod+U"
            active={toolbar.underline}
            onClick={() => run((chain) => chain.toggleUnderline())}
          >
            <Underline />
          </ToolbarButton>
          <ToolbarButton
            label="Strikethrough"
            shortcut="Mod+Shift+X"
            active={toolbar.strike}
            onClick={() => run((chain) => chain.toggleStrike())}
          >
            <Strikethrough />
          </ToolbarButton>
          <ToolbarButton label="Inline code" shortcut="Mod+E" active={toolbar.code} onClick={() => run((chain) => chain.toggleCode())}>
            <Code />
          </ToolbarButton>
          <ToolbarDivider />
          <ToolbarButton
            label="Bullet list"
            shortcut="Mod+Shift+8"
            active={toolbar.bulletList}
            onClick={() => run((chain) => chain.toggleBulletList())}
          >
            <List />
          </ToolbarButton>
          <ToolbarButton
            label="Numbered list"
            shortcut="Mod+Shift+7"
            active={toolbar.orderedList}
            onClick={() => run((chain) => chain.toggleOrderedList())}
          >
            <ListOrdered />
          </ToolbarButton>
          <ToolbarButton
            label="Quote"
            shortcut="Mod+Shift+B"
            active={toolbar.blockquote}
            onClick={() => run((chain) => chain.toggleBlockquote())}
          >
            <Quote />
          </ToolbarButton>
          <ToolbarButton label="Code block" shortcut="Mod+Alt+C" onClick={() => run((chain) => chain.toggleCodeBlock())}>
            <CodeXml />
          </ToolbarButton>
          <ToolbarButton label="Divider" onClick={() => run((chain) => chain.setHorizontalRule())}>
            <Minus />
          </ToolbarButton>
          <ToolbarDivider />
          <ToolbarButton label="Link" active={toolbar.link} onClick={openLinkDialog}>
            <Link2 />
          </ToolbarButton>
          <ToolbarButton
            label="Remove link"
            disabled={!toolbar.link}
            onClick={() => run((chain) => chain.unsetLink())}
          >
            <Unlink />
          </ToolbarButton>
          <ToolbarButton label="Insert image" onClick={() => setImageDialog({ open: true, src: "", alt: "" })}>
            <ImagePlus />
          </ToolbarButton>
          <ToolbarButton label="YouTube video" onClick={() => setYoutubeDialog({ open: true, url: "" })}>
            <Youtube />
          </ToolbarButton>
          <ToolbarButton label="Caption" onClick={() => setCaptionDialog({ open: true, text: "" })}>
            <TextQuote />
          </ToolbarButton>
          <ToolbarDivider />
          <ToolbarButton label="Undo" shortcut="Mod+Z" disabled={!toolbar.canUndo} onClick={() => run((chain) => chain.undo())}>
            <Undo2 />
          </ToolbarButton>
          <ToolbarButton label="Redo" shortcut="Mod+Shift+Z" disabled={!toolbar.canRedo} onClick={() => run((chain) => chain.redo())}>
            <Redo2 />
          </ToolbarButton>
        </div>
        <EditorContent editor={editor} />
      </div>
      <div className="mt-1.5 flex items-center justify-between gap-3 text-xs text-slate-500">
        {uploadingInline ? (
          <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
            <Loader2 className="h-3.5 w-3.5 animate-spin" /> Uploading image...
          </span>
        ) : (
          <span className="tabular-nums">
            {wordCount.toLocaleString()} words
            {readMinutes ? (
              <>
                <span aria-hidden className="mx-1.5 text-slate-300">
                  |
                </span>
                ~{readMinutes} min read
              </>
            ) : null}
          </span>
        )}
        <span className="flex items-center gap-3">
          <span>Paste or drop an image to add it to the body.</span>
          <details className="group relative">
            <summary className="cursor-pointer list-none whitespace-nowrap rounded px-1 py-0.5 font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900">
              Shortcuts
            </summary>
            <div className="absolute bottom-full right-0 z-20 mb-1 w-64 rounded-lg border border-slate-200 bg-white p-3 shadow-lg">
              <div className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1.5">
                {SHORTCUTS.map(([keys, label]) => (
                  <Fragment key={keys}>
                    <span className="text-slate-600">{label}</span>
                    <span>
                      <kbd className="rounded border border-slate-200 bg-slate-50 px-1 py-0.5 font-mono text-[10px] text-slate-600">
                        {prettyShortcut(keys)}
                      </kbd>
                    </span>
                  </Fragment>
                ))}
              </div>
              <p className="mt-2 border-t border-slate-100 pt-1.5 text-[11px] leading-snug text-slate-400">
                On a Mac, ⌘ stands for Ctrl and ⌥ for Alt.
              </p>
            </div>
          </details>
        </span>
      </div>

      <EditorDialog
        open={linkDialog.open}
        onOpenChange={(open) => setLinkDialog((state) => ({ ...state, open }))}
        title={linkDialog.isNew ? "Add a link" : "Edit link"}
        description="Links open in a new tab. Other URL schemes are removed when the post is saved."
        initialFocus="#rte-link-href"
      >
        <form
          onSubmit={(event) => {
            event.preventDefault();
            applyLink();
          }}
          className="space-y-3"
        >
          <div>
            <Label htmlFor="rte-link-href">URL</Label>
            <Input
              id="rte-link-href"
              type="url"
              required
              value={linkDialog.href}
              onChange={(event) => setLinkDialog((state) => ({ ...state, href: event.target.value }))}
              placeholder="https://..."
            />
          </div>
          <div>
            <Label htmlFor="rte-link-text">Link text</Label>
            <Input
              id="rte-link-text"
              value={linkDialog.text}
              onChange={(event) => setLinkDialog((state) => ({ ...state, text: event.target.value }))}
              placeholder="Defaults to the selected words"
            />
          </div>
          <DialogActions onCancel={() => setLinkDialog((state) => ({ ...state, open: false }))} />
        </form>
      </EditorDialog>

      <EditorDialog
        open={youtubeDialog.open}
        onOpenChange={(open) => setYoutubeDialog({ open, url: "" })}
        title="Embed a YouTube video"
        description="Paste the video link. The embed fills the article column."
        initialFocus="#rte-youtube-url"
      >
        <form
          onSubmit={(event) => {
            event.preventDefault();
            applyYoutube();
          }}
          className="space-y-3"
        >
          <div>
            <Label htmlFor="rte-youtube-url">Video link</Label>
            <Input
              id="rte-youtube-url"
              required
              value={youtubeDialog.url}
              onChange={(event) => setYoutubeDialog((state) => ({ ...state, url: event.target.value }))}
              placeholder="https://www.youtube.com/watch?v=..."
            />
          </div>
          <DialogActions onCancel={() => setYoutubeDialog({ open: false, url: "" })} applyLabel="Embed" />
        </form>
      </EditorDialog>

      <EditorDialog
        open={imageDialog.open}
        onOpenChange={(open) => setImageDialog({ open, src: "", alt: "" })}
        title="Insert an image"
        description="Link to an image, or upload one into the media library."
        initialFocus="#rte-image-src"
      >
        <form
          onSubmit={(event) => {
            event.preventDefault();
            applyImage();
          }}
          className="space-y-3"
        >
          <div>
            <Label htmlFor="rte-image-src">Image URL</Label>
            <Input
              id="rte-image-src"
              type="url"
              required
              value={imageDialog.src}
              onChange={(event) => setImageDialog((state) => ({ ...state, src: event.target.value }))}
              placeholder="https://..."
            />
          </div>
          <div>
            <Label htmlFor="rte-image-alt">Alt text</Label>
            <Input
              id="rte-image-alt"
              value={imageDialog.alt}
              onChange={(event) => setImageDialog((state) => ({ ...state, alt: event.target.value }))}
              placeholder="Describe the image for screen readers"
            />
          </div>
          <DialogActions
            onCancel={() => setImageDialog({ open: false, src: "", alt: "" })}
            applyLabel="Insert"
          />
        </form>
      </EditorDialog>

      <EditorDialog
        open={captionDialog.open}
        onOpenChange={(open) => setCaptionDialog({ open, text: "" })}
        title="Add a caption"
        description="Inserted as an italic line after the current block."
        initialFocus="#rte-caption"
      >
        <form
          onSubmit={(event) => {
            event.preventDefault();
            applyCaption();
          }}
          className="space-y-3"
        >
          <div>
            <Label htmlFor="rte-caption">Caption</Label>
            <Input
              id="rte-caption"
              required
              value={captionDialog.text}
              onChange={(event) => setCaptionDialog((state) => ({ ...state, text: event.target.value }))}
              placeholder="What should readers know about this?"
            />
          </div>
          <DialogActions
            onCancel={() => setCaptionDialog({ open: false, text: "" })}
            applyLabel="Add caption"
          />
        </form>
      </EditorDialog>
    </div>
  );
};

export default RichTextEditor;
