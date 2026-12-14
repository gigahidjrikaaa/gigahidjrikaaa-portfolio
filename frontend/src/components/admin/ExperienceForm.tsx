"use client";
import { useState, useEffect } from "react";
import { Loader2 } from "lucide-react";
import AdminModal from "@/components/admin/AdminModal";
import ImageMediaField from "@/components/admin/ImageMediaField";
import AdminField from "@/components/admin/form/AdminField";
import FormSection from "@/components/admin/form/FormSection";
import ToggleRow from "@/components/admin/form/ToggleRow";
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

const titleOptions = [
  "Software Engineer",
  "Full-Stack Developer",
  "Frontend Developer",
  "Backend Developer",
  "UI/UX Designer",
  "Product Designer",
  "AI Engineer",
  "Other",
];

const requiredFieldLabels: Record<string, string> = {
  title: "Role title",
  title_custom: "Custom title",
  company: "Company",
  location: "Location",
  period: "Period",
  description: "Description",
};

const ExperienceForm: React.FC<ExperienceFormProps> = ({ experience, onSave, onCancel }) => {
  const { toast } = useToast();
  const confirmDialog = useConfirm();
  const [formData, setFormData] = useState<ExperienceBase>({
    title: "",
    company: "",
    location: "",
    period: "",
    description: "",
    company_logo_url: "",
    is_current: false,
    display_order: 0,
  });
  const [titlePreset, setTitlePreset] = useState("");
  const [titleCustom, setTitleCustom] = useState("");
  const [startMonth, setStartMonth] = useState("");
  const [endMonth, setEndMonth] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (experience) {
      const preset = titleOptions.includes(experience.title) ? experience.title : "Other";
      setFormData({
        title: experience.title || "",
        company: experience.company || "",
        location: experience.location || "",
        period: experience.period || "",
        description: experience.description || "",
        company_logo_url: experience.company_logo_url || "",
        is_current: experience.is_current || false,
        display_order: experience.display_order || 0,
      });
      setTitlePreset(preset);
      setTitleCustom(preset === "Other" ? experience.title || "" : "");
    }
  }, [experience]);

  const clearError = (field: string) => {
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const formatMonthLabel = (value: string) => {
    if (!value) return "";
    const [year, month] = value.split("-").map(Number);
    if (!year || !month) return "";
    return new Date(year, month - 1).toLocaleString("en-US", { month: "short", year: "numeric" });
  };

  const buildPeriod = (start: string, end: string, isCurrent: boolean) => {
    const startLabel = formatMonthLabel(start);
    if (!startLabel) return "";
    if (isCurrent) return `${startLabel} - Present`;
    const endLabel = formatMonthLabel(end);
    return endLabel ? `${startLabel} - ${endLabel}` : startLabel;
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { id, value, type } = e.target;
    setDirty(true);
    setFormData((prev) => ({
      ...prev,
      [id]: type === "number" ? Number(value) : value,
    }));
    clearError(id);
  };

  const handleCheckboxChange = (checked: boolean) => {
    setDirty(true);
    const nextPeriod = buildPeriod(startMonth, endMonth, checked);
    setFormData((prev) => ({
      ...prev,
      is_current: checked,
      period: nextPeriod || prev.period,
    }));
    clearError("period");
  };

  const handleTitlePresetChange = (value: string) => {
    setDirty(true);
    setTitlePreset(value);
    if (value !== "Other") {
      setFormData((prev) => ({ ...prev, title: value }));
      setTitleCustom("");
      clearError("title");
      clearError("title_custom");
    } else {
      setFormData((prev) => ({ ...prev, title: titleCustom }));
      clearError("title");
    }
  };

  const handleTitleCustomChange = (value: string) => {
    setDirty(true);
    setTitleCustom(value);
    setFormData((prev) => ({ ...prev, title: value }));
    clearError("title_custom");
  };

  const handleStartMonthChange = (value: string) => {
    setDirty(true);
    setStartMonth(value);
    const periodValue = buildPeriod(value, endMonth, formData.is_current);
    if (periodValue) {
      setFormData((prev) => ({ ...prev, period: periodValue }));
      clearError("period");
    }
  };

  const handleEndMonthChange = (value: string) => {
    setDirty(true);
    setEndMonth(value);
    const periodValue = buildPeriod(startMonth, value, formData.is_current);
    if (periodValue) {
      setFormData((prev) => ({ ...prev, period: periodValue }));
      clearError("period");
    }
  };

  const getMissingRequiredFields = () => {
    const missing: string[] = [];
    if (titlePreset === "Other") {
      if (!titleCustom.trim()) missing.push("title_custom");
    } else if (!formData.title.trim()) {
      missing.push("title");
    }
    if (!formData.company.trim()) missing.push("company");
    if (!formData.location.trim()) missing.push("location");
    if (!formData.period.trim()) missing.push("period");
    if (!formData.description.trim()) missing.push("description");
    return missing;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;

    const missing = getMissingRequiredFields();
    if (missing.length > 0) {
      setFieldErrors(
        missing.reduce<Record<string, string>>((acc, field) => {
          acc[field] = `${requiredFieldLabels[field] ?? field} is required.`;
          return acc;
        }, {})
      );
      toast({
        title: `${missing.length} ${missing.length === 1 ? "field needs" : "fields need"} attention`,
        description: `Please complete: ${missing.map((field) => requiredFieldLabels[field] ?? field).join(", ")}.`,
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
      await onSave(formData);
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
      description="Entries appear on the experience timeline in the order set on the list page."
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
        <FormSection id="experience-basics" title="Basics">
          <div className="grid grid-cols-1 gap-x-6 gap-y-4 md:grid-cols-2">
            <AdminField
              id="title"
              label="Role title"
              required
              error={titlePreset === "Other" ? undefined : fieldErrors.title}
              hint="Pick a common title, or choose Other to write your own."
            >
              {({ id, describedBy, invalid }) => (
                <select
                  id={id}
                  aria-describedby={describedBy}
                  aria-invalid={invalid}
                  value={titlePreset || "Other"}
                  onChange={(e) => handleTitlePresetChange(e.target.value)}
                  className={cn(selectClass, invalid && invalidClass)}
                >
                  {titleOptions.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              )}
            </AdminField>
            {titlePreset === "Other" && (
              <AdminField id="title_custom" label="Custom title" required error={fieldErrors.title_custom} full>
                {({ id, describedBy, invalid }) => (
                  <input
                    id={id}
                    aria-describedby={describedBy}
                    aria-invalid={invalid}
                    value={titleCustom}
                    onChange={(e) => handleTitleCustomChange(e.target.value)}
                    placeholder="e.g., Senior Backend Engineer"
                    className={cn(inputClass, invalid && invalidClass)}
                  />
                )}
              </AdminField>
            )}
            <AdminField id="company" label="Company" required error={fieldErrors.company}>
              {({ id, describedBy, invalid }) => (
                <input
                  id={id}
                  aria-describedby={describedBy}
                  aria-invalid={invalid}
                  value={formData.company}
                  onChange={handleChange}
                  placeholder="e.g., Stripe"
                  className={cn(inputClass, invalid && invalidClass)}
                />
              )}
            </AdminField>
            <AdminField id="location" label="Location" required error={fieldErrors.location}>
              {({ id, describedBy, invalid }) => (
                <input
                  id={id}
                  aria-describedby={describedBy}
                  aria-invalid={invalid}
                  value={formData.location}
                  onChange={handleChange}
                  placeholder="e.g., Remote, Jakarta"
                  className={cn(inputClass, invalid && invalidClass)}
                />
              )}
            </AdminField>
          </div>
        </FormSection>

        <FormSection id="experience-period" title="Period">
          <div className="grid grid-cols-1 gap-x-6 gap-y-4 md:grid-cols-2">
            <AdminField id="start_month" label="Start month" optional>
              {({ id, describedBy, invalid }) => (
                <input
                  id={id}
                  aria-describedby={describedBy}
                  aria-invalid={invalid}
                  type="month"
                  value={startMonth}
                  onChange={(e) => handleStartMonthChange(e.target.value)}
                  className={cn(inputClass, invalid && invalidClass)}
                />
              )}
            </AdminField>
            <AdminField
              id="end_month"
              label="End month"
              optional
              hint={formData.is_current ? "Hidden while this entry is marked as current." : undefined}
            >
              {({ id, describedBy, invalid }) => (
                <input
                  id={id}
                  aria-describedby={describedBy}
                  aria-invalid={invalid}
                  type="month"
                  value={endMonth}
                  onChange={(e) => handleEndMonthChange(e.target.value)}
                  disabled={formData.is_current}
                  className={cn(inputClass, invalid && invalidClass)}
                />
              )}
            </AdminField>
          </div>
          <div className="mt-4 space-y-4">
            <AdminField
              id="period"
              label="Period"
              required
              error={fieldErrors.period}
              hint="Shown on the timeline. Pick the months above and this fills in automatically."
              full
            >
              {({ id, describedBy, invalid }) => (
                <input
                  id={id}
                  aria-describedby={describedBy}
                  aria-invalid={invalid}
                  value={formData.period}
                  onChange={handleChange}
                  placeholder="e.g., Jan 2022 - Present"
                  className={cn(inputClass, invalid && invalidClass)}
                />
              )}
            </AdminField>
            <ToggleRow
              label="Current role"
              description="Marks this entry as ongoing and disables the end month."
              checked={formData.is_current}
              onChange={handleCheckboxChange}
            />
          </div>
        </FormSection>

        <FormSection id="experience-details" title="Details">
          <div className="space-y-4">
            <AdminField id="description" label="Description" required error={fieldErrors.description} full>
              {({ id, describedBy, invalid }) => (
                <textarea
                  id={id}
                  aria-describedby={describedBy}
                  aria-invalid={invalid}
                  value={formData.description}
                  onChange={handleChange}
                  rows={4}
                  placeholder="Summarize scope, impact, and achievements"
                  className={cn(textareaClass, invalid && invalidClass)}
                />
              )}
            </AdminField>
            <AdminField id="company_logo_url" label="Company logo" optional full>
              {({ id }) => (
                <ImageMediaField
                  id={id}
                  label=""
                  value={formData.company_logo_url || ""}
                  onChange={(nextValue) => {
                    setDirty(true);
                    setFormData((prev) => ({ ...prev, company_logo_url: nextValue }));
                  }}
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
        </FormSection>
      </form>
    </AdminModal>
  );
};

export default ExperienceForm;
