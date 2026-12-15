"use client";
import { useEffect, useState } from "react";
import { ChevronDown, Loader2 } from "lucide-react";
import AdminModal from "@/components/admin/AdminModal";
import ImageMediaField from "@/components/admin/ImageMediaField";
import AdminField from "@/components/admin/form/AdminField";
import FormSection from "@/components/admin/form/FormSection";
import ToggleRow from "@/components/admin/form/ToggleRow";
import TagInput from "@/components/admin/form/TagInput";
import {
  inputClass,
  textareaClass,
  selectClass,
  invalidClass,
} from "@/components/admin/form/styles";
import { useConfirm } from "@/components/admin/ConfirmProvider";
import { cn } from "@/lib/utils";
import { useToast } from "@/components/ui/toast";
import { ExperienceBase, ExperienceResponse } from "@/services/api";

interface ExperienceFormProps {
  experience?: ExperienceResponse | null;
  onSave: (experience: ExperienceBase) => void | Promise<void>;
  onCancel: () => void;
}

/** Suggestions only: the title is free text, the way LinkedIn and job forms have it. */
const titleSuggestions = [
  "Software Engineer",
  "Full-Stack Developer",
  "Frontend Developer",
  "Backend Developer",
  "AI Engineer",
  "Product Manager",
  "Head of Product",
  "UI/UX Designer",
  "Product Designer",
  "DevOps Engineer",
  "Data Scientist",
  "Community Reviewer",
];

/** LinkedIn's employment types. */
const employmentTypes = [
  "Full-time",
  "Part-time",
  "Self-employed",
  "Freelance",
  "Contract",
  "Internship",
  "Apprenticeship",
  "Volunteer",
];

const workplaceTypes = ["On-site", "Hybrid", "Remote"];

const skillSuggestions = [
  "Python", "TypeScript", "JavaScript", "React", "Next.js", "Node.js", "FastAPI", "PostgreSQL",
  "Redis", "Docker", "AWS", "Solidity", "Machine Learning", "Product Management", "System Design",
];

const emptyForm = (): ExperienceBase => ({
  title: "",
  company: "",
  location: "",
  period: "",
  description: "",
  company_logo_url: "",
  is_current: false,
  employment_type: null,
  workplace_type: null,
  skills: null,
  link_url: null,
  display_order: 0,
});

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/** "Jan 2025" -> "2025-01"; null when the month name is not recognised. */
function toMonthValue(name: string, year: string): string | null {
  const index = MONTHS.indexOf(name.slice(0, 3).toLowerCase());
  if (index < 0 || !/^\d{4}$/.test(year)) return null;
  return `${year}-${String(index + 1).padStart(2, "0")}`;
}

function monthLabel(value: string): string {
  if (!value) return "";
  const [year, month] = value.split("-").map(Number);
  if (!year || !month) return "";
  return new Date(year, month - 1).toLocaleString("en-US", { month: "short", year: "numeric" });
}

/** Reads the start and end month back out of text written as "Jan 2025 - Present". */
function monthsFromPeriod(period: string): { start: string; end: string } {
  const match = period
    .trim()
    .match(/^([A-Za-z]+)\s+(\d{4})(?:\s*-\s*(Present|([A-Za-z]+)\s+(\d{4})))?/i);
  if (!match) return { start: "", end: "" };
  const start = toMonthValue(match[1], match[2]);
  const end = match[3] && match[4] ? toMonthValue(match[4], match[5]) ?? "" : "";
  return { start: start ?? "", end };
}

const splitSkills = (value?: string | null) =>
  (value || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

const fieldLabels: Record<string, string> = {
  title: "Job title",
  company: "Company",
  location: "Location",
  start_month: "Start month",
  description: "Description",
  link_url: "Link",
  period: "Displayed text",
};

const ExperienceForm: React.FC<ExperienceFormProps> = ({ experience, onSave, onCancel }) => {
  const { toast } = useToast();
  const confirmDialog = useConfirm();
  const [formData, setFormData] = useState<ExperienceBase>(emptyForm);
  const [skills, setSkills] = useState<string[]>([]);
  const [startMonth, setStartMonth] = useState("");
  const [endMonth, setEndMonth] = useState("");
  const [periodTextOpen, setPeriodTextOpen] = useState(false);
  const [extrasOpen, setExtrasOpen] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (!experience) return;
    setFormData({
      ...experience,
      employment_type: experience.employment_type ?? null,
      workplace_type: experience.workplace_type ?? null,
      skills: experience.skills ?? null,
      link_url: experience.link_url ?? null,
    });
    setSkills(splitSkills(experience.skills));
    const months = monthsFromPeriod(experience.period || "");
    setStartMonth(months.start);
    setEndMonth(experience.is_current ? "" : months.end);
    // Text that was never written as "Mon YYYY - Mon YYYY" needs a look.
    setPeriodTextOpen(!months.start);
    setExtrasOpen(Boolean(experience.skills || experience.link_url || experience.company_logo_url));
  }, [experience]);

  const clearError = (field: string) =>
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });

  const patch = (changes: Partial<ExperienceBase>, cleared: string[] = []) => {
    setDirty(true);
    setFormData((prev) => ({ ...prev, ...changes }));
    cleared.forEach(clearError);
  };

  const buildPeriod = (start: string, end: string, isCurrent: boolean) => {
    const startLabel = monthLabel(start);
    if (!startLabel) return "";
    if (isCurrent) return `${startLabel} - Present`;
    const endLabel = monthLabel(end);
    return endLabel ? `${startLabel} - ${endLabel}` : startLabel;
  };

  /** The displayed text follows the month pickers unless it is edited by hand. */
  const syncPeriod = (start: string, end: string, isCurrent: boolean, current: ExperienceBase) => {
    const next = buildPeriod(start, end, isCurrent);
    return next ? { ...current, period: next } : current;
  };

  const onStartMonth = (value: string) => {
    setStartMonth(value);
    setFormData((prev) => syncPeriod(value, endMonth, prev.is_current, prev));
    setDirty(true);
    clearError("start_month");
  };

  const onEndMonth = (value: string) => {
    setEndMonth(value);
    setFormData((prev) => syncPeriod(startMonth, value, prev.is_current, prev));
    setDirty(true);
    clearError("start_month");
  };

  const onCurrent = (checked: boolean) => {
    setFormData((prev) => syncPeriod(startMonth, endMonth, checked, { ...prev, is_current: checked }));
    setDirty(true);
    clearError("start_month");
  };

  const onWorkplace = (value: string) =>
    patch({ workplace_type: formData.workplace_type === value ? null : value });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;

    const errors: Record<string, string> = {};
    if (!formData.title.trim()) errors.title = "Job title is required.";
    if (!formData.company.trim()) errors.company = "Company is required.";
    if (!formData.location.trim()) errors.location = "Location is required.";
    if (!formData.period.trim()) {
      errors[periodTextOpen ? "period" : "start_month"] = periodTextOpen
        ? "Write the text to show, or pick the months."
        : "Pick a start month, or write the displayed text.";
    }
    if (!formData.description.trim()) errors.description = "Description is required.";
    if (formData.link_url && !/^https?:\/\/.+\..+/i.test(formData.link_url.trim())) {
      errors.link_url = "Enter a full link starting with https://";
    }

    const missing = Object.keys(errors);
    if (missing.length > 0) {
      setFieldErrors(errors);
      if (missing[0] === "link_url") setExtrasOpen(true);
      toast({
        title: `${missing.length} ${missing.length === 1 ? "field needs" : "fields need"} attention`,
        description: `Please complete: ${missing.map((field) => fieldLabels[field] ?? field).join(", ")}.`,
        variant: "error",
      });
      requestAnimationFrame(() => {
        const target = document.getElementById(missing[0]);
        target?.scrollIntoView({ behavior: "smooth", block: "center" });
        target?.focus();
      });
      return;
    }

    setFieldErrors({});
    setIsSaving(true);
    try {
      await onSave({ ...formData, skills: skills.length ? skills.join(", ") : null });
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancel = async () => {
    if (dirty) {
      const discard = await confirmDialog({
        title: "Discard these changes?",
        description: "What you entered in this form has not been saved.",
        confirmLabel: "Discard",
      });
      if (!discard) return;
    }
    onCancel();
  };

  return (
    <AdminModal
      title={experience ? "Edit experience" : "Add experience"}
      description="Only the role, the company, where, when and what you did are needed. The rest is optional."
      onClose={onCancel}
      size="lg"
      dirty={dirty && !isSaving}
      footer={
        <>
          <button
            type="button"
            onClick={handleCancel}
            disabled={isSaving}
            className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition hover:text-slate-900 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="experience-form"
            disabled={isSaving}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSaving ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                Saving...
              </>
            ) : (
              "Save experience"
            )}
          </button>
        </>
      }
    >
      <form id="experience-form" onSubmit={handleSubmit} noValidate className="space-y-8">
        <FormSection id="experience-role" title="Role">
          <div className="grid grid-cols-1 gap-x-6 gap-y-4 md:grid-cols-2">
            <AdminField id="title" label="Job title" required error={fieldErrors.title} full>
              {({ id, describedBy, invalid }) => (
                <>
                  <input
                    id={id}
                    list="experience-title-options"
                    aria-describedby={describedBy}
                    aria-invalid={invalid}
                    value={formData.title}
                    onChange={(e) => patch({ title: e.target.value }, ["title"])}
                    placeholder="e.g., Senior Backend Engineer"
                    autoComplete="off"
                    className={cn(inputClass, invalid && invalidClass)}
                  />
                  <datalist id="experience-title-options">
                    {titleSuggestions.map((option) => (
                      <option key={option} value={option} />
                    ))}
                  </datalist>
                </>
              )}
            </AdminField>
            <AdminField id="company" label="Company" required error={fieldErrors.company}>
              {({ id, describedBy, invalid }) => (
                <input
                  id={id}
                  aria-describedby={describedBy}
                  aria-invalid={invalid}
                  value={formData.company}
                  onChange={(e) => patch({ company: e.target.value }, ["company"])}
                  placeholder="e.g., Sumbu Labs"
                  className={cn(inputClass, invalid && invalidClass)}
                />
              )}
            </AdminField>
            <AdminField
              id="employment_type"
              label="Employment type"
              optional
              hint="How you were engaged, as LinkedIn lists it."
            >
              {({ id, describedBy }) => (
                <select
                  id={id}
                  aria-describedby={describedBy}
                  value={formData.employment_type ?? ""}
                  onChange={(e) => patch({ employment_type: e.target.value || null })}
                  className={selectClass}
                >
                  <option value="">Select</option>
                  {employmentTypes.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              )}
            </AdminField>
            <AdminField id="location" label="Location" required error={fieldErrors.location}>
              {({ id, describedBy, invalid }) => (
                <input
                  id={id}
                  aria-describedby={describedBy}
                  aria-invalid={invalid}
                  value={formData.location}
                  onChange={(e) => patch({ location: e.target.value }, ["location"])}
                  placeholder="e.g., Yogyakarta, Indonesia"
                  className={cn(inputClass, invalid && invalidClass)}
                />
              )}
            </AdminField>
          </div>

          <AdminField id="workplace_type" label="Workplace" optional className="mt-4">
            {({ id }) => (
              <div role="radiogroup" id={id} aria-label="Workplace" className="inline-flex rounded-lg border border-slate-200 bg-white p-1">
                {workplaceTypes.map((option) => {
                  const active = formData.workplace_type === option;
                  return (
                    <button
                      key={option}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => onWorkplace(option)}
                      className={cn(
                        "rounded-md px-4 py-1.5 text-sm font-medium transition",
                        active ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                      )}
                    >
                      {option}
                    </button>
                  );
                })}
              </div>
            )}
          </AdminField>
        </FormSection>

        <FormSection id="experience-period" title="Dates">
          <div className="grid grid-cols-1 gap-x-6 gap-y-4 md:grid-cols-2">
            <AdminField
              id="start_month"
              label="Start month"
              required={!periodTextOpen}
              error={fieldErrors.start_month}
            >
              {({ id, describedBy, invalid }) => (
                <input
                  id={id}
                  aria-describedby={describedBy}
                  aria-invalid={invalid}
                  type="month"
                  value={startMonth}
                  onChange={(e) => onStartMonth(e.target.value)}
                  className={cn(inputClass, invalid && invalidClass)}
                />
              )}
            </AdminField>
            <AdminField
              id="end_month"
              label="End month"
              optional
              hint={formData.is_current ? "Left open while this is your current role." : undefined}
            >
              {({ id, describedBy, invalid }) => (
                <input
                  id={id}
                  aria-describedby={describedBy}
                  aria-invalid={invalid}
                  type="month"
                  value={endMonth}
                  min={startMonth || undefined}
                  onChange={(e) => onEndMonth(e.target.value)}
                  disabled={formData.is_current}
                  className={cn(inputClass, invalid && invalidClass)}
                />
              )}
            </AdminField>
          </div>

          <div className="mt-4 space-y-3">
            <ToggleRow
              label="I currently work here"
              description="Shows the role as ongoing and leaves the end month open."
              checked={formData.is_current}
              onChange={onCurrent}
            />
            {periodTextOpen ? (
              <AdminField
                id="period"
                label="Displayed text"
                required
                error={fieldErrors.period}
                hint="Written by hand for this entry. Pick both months above to fill it in automatically."
              >
                {({ id, describedBy, invalid }) => (
                  <input
                    id={id}
                    aria-describedby={describedBy}
                    aria-invalid={invalid}
                    value={formData.period}
                    onChange={(e) => patch({ period: e.target.value }, ["period"])}
                    placeholder="e.g., Jan 2022 - Present"
                    className={cn(inputClass, invalid && invalidClass)}
                  />
                )}
              </AdminField>
            ) : (
              <button
                type="button"
                onClick={() => setPeriodTextOpen(true)}
                className="inline-flex items-center gap-1 text-sm font-medium text-slate-500 transition hover:text-slate-900"
              >
                Shown as: {formData.period}
                <span className="underline underline-offset-4">Edit text</span>
              </button>
            )}
          </div>
        </FormSection>

        <FormSection id="experience-details" title="What you did">
          <AdminField
            id="description"
            label="Description"
            required
            error={fieldErrors.description}
            trailing={<span className="text-xs tabular-nums text-slate-400">{formData.description.length}/10000</span>}
            full
          >
            {({ id, describedBy, invalid }) => (
              <textarea
                id={id}
                aria-describedby={describedBy}
                aria-invalid={invalid}
                value={formData.description}
                onChange={(e) => patch({ description: e.target.value }, ["description"])}
                rows={6}
                placeholder={"What you owned, what you built, what came of it\nOne point per line becomes a bullet on the site"}
                className={cn(textareaClass, invalid && invalidClass)}
              />
            )}
          </AdminField>
        </FormSection>

        <FormSection id="experience-extras" title="More detail" description="Optional. Anything you add here shows on the role's detail view.">
          <button
            type="button"
            aria-expanded={extrasOpen}
            onClick={() => setExtrasOpen((open) => !open)}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-700 transition hover:text-slate-900"
          >
            <ChevronDown className={cn("h-4 w-4 transition-transform", extrasOpen && "rotate-180")} aria-hidden />
            {extrasOpen ? "Hide these fields" : "Add skills, a link or a logo"}
          </button>

          {extrasOpen ? (
            <div className="mt-4 space-y-4">
              <AdminField
                id="skills"
                label="Skills"
                optional
                hint="Tools and methods you used here. Press Enter after each."
              >
                {({ id, describedBy }) => (
                  <TagInput
                    id={id}
                    describedBy={describedBy}
                    value={skills}
                    suggestions={skillSuggestions}
                    placeholder="e.g., Next.js"
                    onChange={(next) => {
                      setSkills(next);
                      setDirty(true);
                    }}
                  />
                )}
              </AdminField>
              <AdminField
                id="link_url"
                label="Link"
                optional
                error={fieldErrors.link_url}
                hint="The product, a write-up, or the company page."
              >
                {({ id, describedBy, invalid }) => (
                  <input
                    id={id}
                    type="url"
                    aria-describedby={describedBy}
                    aria-invalid={invalid}
                    value={formData.link_url ?? ""}
                    onChange={(e) => patch({ link_url: e.target.value || null }, ["link_url"])}
                    placeholder="https://"
                    className={cn(inputClass, invalid && invalidClass)}
                  />
                )}
              </AdminField>
              <AdminField id="company_logo_url" label="Company logo" optional full>
                {({ id }) => (
                  <ImageMediaField
                    id={id}
                    label=""
                    value={formData.company_logo_url || ""}
                    onChange={(nextValue) => patch({ company_logo_url: nextValue })}
                    previewAlt="Company logo preview"
                    uploadFolder="experience/logos"
                    previewWidth={48}
                    previewHeight={48}
                    previewImageClassName="h-12 w-12 rounded-md object-contain bg-white"
                    previewHint="Shown next to the entry on the timeline."
                  />
                )}
              </AdminField>
            </div>
          ) : null}
        </FormSection>
      </form>
    </AdminModal>
  );
};

export default ExperienceForm;
