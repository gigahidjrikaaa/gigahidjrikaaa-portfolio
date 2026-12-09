"use client";

import { useEffect, useState } from "react";
import { useFormContext, useWatch } from "react-hook-form";
import { ExternalLink } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { adminApi } from "@/services/api";
import { parseList } from "@/lib/blogContent";
import { cn } from "@/lib/utils";
import FieldShell from "../FieldShell";
import SectionHeading from "../SectionHeading";
import { statusOptions, type BlogPostFormValues, type BlogPostStatus } from "../formValues";

interface TaxonomyFieldProps {
  name: "category" | "tags";
  label: string;
  hint: string;
  placeholder: string;
  suggestions: string[];
  maxSuggestions: number;
  tag?: boolean;
}

/** Free-text input with chips for what is already added and one-tap suggestions. */
const TaxonomyField = ({ name, label, hint, placeholder, suggestions, maxSuggestions, tag = false }: TaxonomyFieldProps) => {
  const { register, setValue, formState } = useFormContext<BlogPostFormValues>();
  const value = useWatch({ name }) || "";
  const items = parseList(value);
  const rest = suggestions.filter(
    (suggestion) => !items.some((item) => item.toLowerCase() === suggestion.toLowerCase())
  );

  const write = (next: string[]) =>
    setValue(name, next.join("; "), { shouldValidate: true, shouldDirty: true });

  const add = (item: string) => {
    if (items.some((existing) => existing.toLowerCase() === item.toLowerCase())) return;
    write([...items, item]);
  };

  return (
    <FieldShell fieldId={name} label={label} hint={hint} error={formState.errors[name]?.message as string | undefined}>
      {({ describedBy, invalid }) => (
        <>
          <Input
            id={name}
            autoComplete="off"
            placeholder={placeholder}
            aria-invalid={invalid}
            aria-describedby={describedBy}
            {...register(name)}
          />
          {items.length + Math.min(rest.length, maxSuggestions) > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {items.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => write(items.filter((existing) => existing !== item))}
                  aria-label={`Remove ${tag ? "tag" : "category"} ${item}`}
                  className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-2.5 py-1 text-xs font-medium text-white transition hover:bg-slate-700"
                >
                  {tag ? "#" : ""}
                  {item}
                  <span aria-hidden>&times;</span>
                </button>
              ))}
              {rest.slice(0, maxSuggestions).map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => add(item)}
                  aria-label={`Add ${tag ? "tag" : "category"} ${item}`}
                  className="rounded-full border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:border-slate-400 hover:text-slate-900"
                >
                  {tag ? "+" : ""}
                  {tag ? "#" : ""}
                  {item}
                </button>
              ))}
            </div>
          ) : null}
        </>
      )}
    </FieldShell>
  );
};

const PublishingSection = () => {
  const { register, setValue, formState } = useFormContext<BlogPostFormValues>();
  const errors = formState.errors;
  const status = useWatch({ name: "status" }) || "draft";
  const isFeatured = Boolean(useWatch({ name: "is_featured" }));
  const isExternal = Boolean(useWatch({ name: "is_external" }));
  const [suggestions, setSuggestions] = useState<{ categories: string[]; tags: string[] }>({
    categories: [],
    tags: [],
  });

  useEffect(() => {
    let cancelled = false;
    adminApi
      .getBlogPosts()
      .then((posts) => {
        if (cancelled) return;
        const collect = (values: (string | undefined)[]) =>
          Array.from(new Set(values.flatMap((value) => parseList(value)))).sort((a, b) =>
            a.localeCompare(b)
          );
        setSuggestions({
          categories: collect(posts.map((post) => post.category)),
          tags: collect(posts.map((post) => post.tags)),
        });
      })
      .catch(() => {
        // Suggestions are a convenience; the fields work without them.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const publishBlocked = status === "published";

  return (
    <section id="editor-section-publishing" data-section-id="publishing" className="scroll-mt-4 space-y-5">
      <SectionHeading
        index="02"
        title="Publishing"
        description="Who can see the post, and how it is grouped."
      />

      <FieldShell
        fieldId="status"
        label="Status"
        hint={statusOptions.find((option) => option.value === status)?.hint}
        error={errors.status?.message}
      >
        {({ describedBy }) => (
          <div
            id="status"
            role="group"
            aria-label="Status"
            aria-describedby={describedBy}
            className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5"
          >
            {statusOptions.map((option) => {
              const active = status === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setValue("status", option.value as BlogPostStatus, { shouldValidate: true, shouldDirty: true })}
                  className={cn(
                    "rounded-md px-3 py-1.5 text-sm font-medium transition",
                    active ? "bg-white text-slate-900 shadow-sm ring-1 ring-slate-200" : "text-slate-500 hover:text-slate-800"
                  )}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        )}
      </FieldShell>

      <FieldShell
        fieldId="is_featured"
        label="Feature this post"
        hint="Shows a Featured badge on the card. The most recently published featured post becomes the large hero on the blog page."
      >
        {() => (
          <Switch
            id="is_featured"
            checked={isFeatured}
            onCheckedChange={(checked) => setValue("is_featured", checked, { shouldDirty: true })}
          />
        )}
      </FieldShell>

      <div className="grid gap-5 md:grid-cols-2">
        <TaxonomyField
          name="category"
          label="Category"
          hint="One or two broad themes. Shown as a badge on cards and used as a filter on the blog."
          placeholder="e.g. AI"
          suggestions={suggestions.categories}
          maxSuggestions={8}
        />
        <TaxonomyField
          name="tags"
          label="Tags"
          hint="Three to six specific keywords. Separate them with ; or commas."
          placeholder="e.g. ai; product; design"
          suggestions={suggestions.tags}
          maxSuggestions={10}
          tag
        />
      </div>

      <FieldShell
        fieldId="is_external"
        label="External article"
        hint="For a post published elsewhere, such as Medium or LinkedIn. Its card opens the original, so there is no body to write."
      >
        {() => (
          <Switch
            id="is_external"
            checked={isExternal}
            onCheckedChange={(checked) => setValue("is_external", checked, { shouldValidate: true, shouldDirty: true })}
          />
        )}
      </FieldShell>

      {isExternal ? (
        <>
          <p className="flex items-start gap-2.5 rounded-lg border border-sky-200 bg-sky-50 px-4 py-3 text-sm leading-relaxed text-sky-800">
            <ExternalLink className="mt-0.5 h-4 w-4 shrink-0 text-sky-500" />
            <span>
              Visitors who click this card leave the site for the original article. Fill in the details so the card
              and its link preview look right.
            </span>
          </p>
          <div className="grid gap-5 md:grid-cols-2">
            <FieldShell
              fieldId="external_url"
              label="Original URL"
              required
              publishing={publishBlocked}
              hint="The full address of the published article."
              error={errors.external_url?.message}
            >
              {({ describedBy, invalid }) => (
                <Input
                  id="external_url"
                  type="url"
                  autoComplete="off"
                  placeholder="https://medium.com/..."
                  aria-invalid={invalid}
                  aria-describedby={describedBy}
                  {...register("external_url")}
                />
              )}
            </FieldShell>
            <FieldShell
              fieldId="external_source"
              label="Source"
              hint="Where it was published. Shown on the card, for example Medium or LinkedIn."
              error={errors.external_source?.message}
            >
              {({ describedBy, invalid }) => (
                <Input
                  id="external_source"
                  autoComplete="off"
                  placeholder="e.g., Medium"
                  aria-invalid={invalid}
                  aria-describedby={describedBy}
                  {...register("external_source")}
                />
              )}
            </FieldShell>
          </div>
        </>
      ) : null}
    </section>
  );
};

export default PublishingSection;
