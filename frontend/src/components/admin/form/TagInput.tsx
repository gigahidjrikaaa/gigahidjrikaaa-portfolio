"use client";

import { KeyboardEvent, useId, useState } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

export interface TagInputProps {
  id?: string;
  value: string[];
  onChange: (tags: string[]) => void;
  /** Offered under the field while typing. Anything else can still be typed. */
  suggestions?: string[];
  placeholder?: string;
  disabled?: boolean;
  invalid?: boolean;
  describedBy?: string;
  maxTags?: number;
}

const clean = (raw: string) => raw.trim().replace(/^,+|,+$/g, "");

/**
 * Type, press Enter or comma to add. Backspace on an empty field removes the
 * last tag. Free text with suggestions, never a closed list.
 */
export default function TagInput({
  id: idProp,
  value,
  onChange,
  suggestions = [],
  placeholder = "Type and press Enter",
  disabled = false,
  invalid = false,
  describedBy,
  maxTags = 30,
}: TagInputProps) {
  const autoId = useId();
  const id = idProp ?? autoId;
  const [draft, setDraft] = useState("");
  const listId = `${id}-options`;

  const add = (raw: string) => {
    const tag = clean(raw).toLowerCase();
    setDraft("");
    if (!tag || value.length >= maxTags) return;
    if (value.some((existing) => existing.toLowerCase() === tag)) return;
    onChange([...value, tag]);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter" || event.key === ",") {
      event.preventDefault();
      add(draft);
    } else if (event.key === "Backspace" && !draft && value.length) {
      onChange(value.slice(0, -1));
    }
  };

  const matches = draft
    ? suggestions.filter(
        (item) => item.toLowerCase().includes(draft.toLowerCase()) && !value.some((tag) => tag.toLowerCase() === item.toLowerCase())
      )
    : [];

  return (
    <div className={cn("flex min-h-10 flex-wrap items-center gap-1.5 rounded-lg border bg-white px-2 py-1.5 shadow-xs", invalid ? "border-rose-400" : "border-slate-200")}>
      {value.map((tag) => (
        <span
          key={tag}
          className="inline-flex items-center gap-1 rounded-full bg-slate-100 pl-2.5 pr-1 text-sm text-slate-700"
        >
          {tag}
          <button
            type="button"
            aria-label={`Remove ${tag}`}
            disabled={disabled}
            onClick={() => onChange(value.filter((item) => item !== tag))}
            className="flex h-5 w-5 items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-200 hover:text-slate-700"
          >
            <X className="h-3 w-3" aria-hidden />
          </button>
        </span>
      ))}
      <input
        id={id}
        role="combobox"
        aria-expanded={matches.length > 0}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-describedby={describedBy}
        aria-invalid={invalid || undefined}
        disabled={disabled}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={onKeyDown}
        onBlur={() => add(draft)}
        placeholder={value.length ? "" : placeholder}
        autoComplete="off"
        className="h-6 min-w-28 flex-1 bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400"
      />
      {matches.length ? (
        <ul id={listId} className="w-full border-t border-slate-100 pt-1.5">
          {matches.slice(0, 8).map((item) => (
            <li key={item}>
              <button
                type="button"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => add(item)}
                className="w-full rounded-md px-2 py-1 text-left text-sm text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
              >
                {item}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
