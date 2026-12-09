"use client";

import { useFormContext, useWatch } from "react-hook-form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import FieldShell from "../FieldShell";
import ImageField from "../ImageField";
import SectionHeading from "../SectionHeading";
import type { BlogPostFormValues } from "../formValues";

const SEO_TITLE_LIMIT = 60;
const SEO_DESCRIPTION_LIMIT = 160;

const CharCount = ({ value, limit }: { value: string; limit: number }) => {
  const over = value.length > limit;
  return (
    <span className={cn("text-[11px] tabular-nums", over ? "font-semibold text-rose-600" : "text-slate-400")}>
      {value.length}/{limit}
    </span>
  );
};

const SeoSection = () => {
  const { register, formState } = useFormContext<BlogPostFormValues>();
  const errors = formState.errors;
  const seoTitle = useWatch({ name: "seo_title" }) || "";
  const seoDescription = useWatch({ name: "seo_description" }) || "";

  return (
    <section id="editor-section-seo" data-section-id="seo" className="scroll-mt-4 space-y-5">
      <SectionHeading
        index="03"
        title="SEO and sharing"
        description="How the post appears in search results and link previews. Empty fields fall back to the title, excerpt and cover image."
      />

      <FieldShell
        fieldId="seo_title"
        label="SEO title"
        hint="Aim for 50 to 60 characters with the main keyword."
        error={errors.seo_title?.message}
        trailing={<CharCount value={seoTitle} limit={SEO_TITLE_LIMIT} />}
      >
        {({ describedBy, invalid }) => (
          <Input
            id="seo_title"
            autoComplete="off"
            placeholder="Defaults to the post title"
            aria-invalid={invalid}
            aria-describedby={describedBy}
            {...register("seo_title")}
          />
        )}
      </FieldShell>

      <FieldShell
        fieldId="seo_description"
        label="SEO description"
        hint="150 to 160 characters. Shown under search results and on link previews."
        error={errors.seo_description?.message}
        trailing={<CharCount value={seoDescription} limit={SEO_DESCRIPTION_LIMIT} />}
      >
        {({ describedBy, invalid }) => (
          <Textarea
            id="seo_description"
            rows={3}
            placeholder="Defaults to the excerpt"
            aria-invalid={invalid}
            aria-describedby={describedBy}
            {...register("seo_description")}
          />
        )}
      </FieldShell>

      <FieldShell
        fieldId="seo_keywords"
        label="SEO keywords"
        hint="Optional. Three to six keywords, separated with ; or commas."
        error={errors.seo_keywords?.message}
      >
        {({ describedBy, invalid }) => (
          <Input
            id="seo_keywords"
            autoComplete="off"
            placeholder="keyword1; keyword2"
            aria-invalid={invalid}
            aria-describedby={describedBy}
            {...register("seo_keywords")}
          />
        )}
      </FieldShell>

      <ImageField
        name="og_image_url"
        fieldId="og_image_url"
        label="Open Graph image"
        hint="The image in link previews on X, LinkedIn and WhatsApp. If empty, the cover image is used. 1200x630 (1.91:1) is the standard."
        variant="og"
      />
    </section>
  );
};

export default SeoSection;
