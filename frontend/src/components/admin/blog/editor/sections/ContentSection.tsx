"use client";

import { useEffect, useState } from "react";
import { useFormContext, useWatch } from "react-hook-form";
import { TriangleAlert } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { findUnsupportedTags } from "@/lib/blogContent";
import { SITE_URL } from "@/lib/site";
import FieldShell from "../FieldShell";
import ImageField from "../ImageField";
import RichTextEditor from "../RichTextEditor";
import SectionHeading from "../SectionHeading";
import type { BlogPostFormValues } from "../formValues";

const sameList = (a: string[], b: string[]) => a.length === b.length && a.every((item, index) => item === b[index]);

interface ContentSectionProps {
  /** The body as loaded or restored; changes to it replace the editor content. */
  loadedContent: string;
  /** A saved post keeps its address; a new one gets it from the title. */
  savedPost: boolean;
}

const ContentSection = ({ loadedContent, savedPost }: ContentSectionProps) => {
  const { register, watch, getValues, formState } = useFormContext<BlogPostFormValues>();
  const errors = formState.errors;
  const isExternal = Boolean(useWatch({ name: "is_external" }));
  const status = useWatch({ name: "status" }) || "draft";
  // Only publishing needs a body; drafts and coming-soon cards may stay empty.
  const bodyRequired = status === "published" && !isExternal;
  const slug = useWatch({ name: "slug" }) || "";
  const [unsupportedTags, setUnsupportedTags] = useState<string[]>([]);

  // Subscribe through the callback form so typing in the body does not
  // re-render this section just to re-check the tag list.
  useEffect(() => {
    const update = () => {
      const next = findUnsupportedTags(getValues("content"));
      setUnsupportedTags((current) => (sameList(current, next) ? current : next));
    };
    update();
    const subscription = watch((_values, { name }) => {
      if (!name || name === "content") update();
    });
    return () => subscription.unsubscribe();
  }, [watch, getValues]);

  return (
    <section id="editor-section-content" data-section-id="content" className="scroll-mt-4 space-y-5">
      <SectionHeading
        index="01"
        title="Content"
        description="What the article says, and the image that introduces it."
      />

      <FieldShell
        fieldId="title"
        label="Title"
        required
        hint="A clear, benefit-led headline. It is also the page title unless an SEO title is set."
        error={errors.title?.message}
      >
        {({ describedBy, invalid }) => (
          <Input
            id="title"
            required
            autoComplete="off"
            placeholder="e.g., Designing trust in Web3"
            aria-invalid={invalid}
            aria-describedby={describedBy}
            {...register("title")}
          />
        )}
      </FieldShell>

      <FieldShell
        fieldId="slug"
        label="Slug"
        required
        hint={
          <>
            The article address:{" "}
            <span className="break-all font-medium text-slate-700">
              {SITE_URL}/blog/{slug || "your-post"}
            </span>
            .{" "}
            {savedPost
              ? "Changing it changes the article's address, so links to the old one stop working."
              : "Filled in from the title until you edit it."}
          </>
        }
        error={errors.slug?.message}
      >
        {({ describedBy, invalid }) => (
          <Input
            id="slug"
            required
            autoComplete="off"
            spellCheck={false}
            placeholder="designing-trust-web3"
            aria-invalid={invalid}
            aria-describedby={describedBy}
            {...register("slug")}
          />
        )}
      </FieldShell>

      {isExternal ? null : (
        <>
          <FieldShell
            fieldId="content"
            label="Body"
            required={bodyRequired}
            publishing={bodyRequired}
            hint="Headings, short paragraphs and lists read best. Formatting that survives saving: bold, italic, underline, strike, code, code blocks, lists, quotes, links, images and YouTube embeds."
            error={errors.content?.message}
          >
            {() => <RichTextEditor loadedContent={loadedContent} />}
          </FieldShell>

          {unsupportedTags.length > 0 ? (
            <p className="flex items-start gap-1.5 text-xs text-amber-700">
              <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>
                Pasted formatting that is removed when the post is saved:{" "}
                <span className="font-medium">{unsupportedTags.join(", ")}</span>.
              </span>
            </p>
          ) : null}
        </>
      )}

      <FieldShell
        fieldId="excerpt"
        label="Excerpt"
        hint="One or two sentences shown under the title on the article and on cards. Used as the share description when no SEO description is set."
        error={errors.excerpt?.message}
      >
        {({ describedBy, invalid }) => (
          <Textarea
            id="excerpt"
            rows={4}
            placeholder="Short summary shown on cards"
            aria-invalid={invalid}
            aria-describedby={describedBy}
            {...register("excerpt")}
          />
        )}
      </FieldShell>

      <ImageField
        name="cover_image_url"
        fieldId="cover_image_url"
        label="Cover image"
        hint="Shown at the top of the article and on cards. 1200x675 (16:9) works best."
        variant="cover"
      />
    </section>
  );
};

export default ContentSection;
