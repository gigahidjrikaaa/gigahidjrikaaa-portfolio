"use client";
import { useEffect, useMemo, useState } from "react";
import {
  Award,
  ClipboardCheck,
  Cpu,
  GraduationCap,
  Languages,
  Loader2,
  ShieldCheck,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import AdminModal from "@/components/admin/AdminModal";
import ImageMediaField from "@/components/admin/ImageMediaField";
import AdminField from "@/components/admin/form/AdminField";
import FormSection from "@/components/admin/form/FormSection";
import {
  inputClass,
  textareaClass,
  selectClass,
  invalidClass,
} from "@/components/admin/form/styles";
import { useConfirm } from "@/components/admin/ConfirmProvider";
import { cn } from "@/lib/utils";
import { useToast } from "@/components/ui/toast";
import { CertificateBase, CertificateResponse } from "@/services/api";
import {
  CERTIFICATE_TYPE_OPTIONS,
  CREDENTIAL_STATUS_OPTIONS,
  deriveCredentialStatus,
  getCertificateTypeMeta,
  getCredentialStatusLabel,
  getImportantFieldLabels,
  type CertificateTypeValue,
} from "@/lib/certificateMeta";

const copy = {
  addTitle: "Add certificate",
  editTitle: "Edit certificate",
  description:
    "Pick a certificate type first. The form shows the most useful fields for that credential category.",
  fields: {
    title: "Title",
    customTypeLabel: "Custom type label",
    issuer: "Issuer",
    authority: "Authority",
    issueDate: "Issue date",
    expiryDate: "Expiry date",
    credentialStatus: "Credential status",
    credentialId: "Credential ID",
    credentialUrl: "Credential URL",
    specialization: "Specialization",
    level: "Level",
    result: "Result",
    learningHours: "Learning hours",
    skills: "Skills",
    region: "Region",
    customDetails: "Custom details",
    description: "Description",
  },
  actions: {
    cancel: "Cancel",
    save: "Save certificate",
  },
  hints: {
    statusAuto:
      "Auto derives status from dates: future issue date = In progress, past expiry = Expired, future expiry = Active, no expiry = Does not expire.",
    issuer: "Organization or platform that issued the credential.",
    issueDate: "Shown with the credential on the site.",
    credentialUrl: "Link a visitor can open to verify this credential.",
    expiryDate: "Leave empty if the credential does not expire.",
    skills: "Comma separated, shown with the certificate.",
    description: "A sentence or two about what the credential covers.",
  },
  toggles: {
    toManual: "Switch to manual",
    toAuto: "Use auto status",
  },
  placeholders: {
    title: "e.g., AWS Certified Solutions Architect - Associate",
    issuer: "e.g., Amazon Web Services",
    authority: "e.g., PMI, ISACA, Government Agency",
    credentialId: "e.g., ABCD-1234",
    credentialUrl: "https://...",
    specialization: "e.g., Cloud Architecture, Data Analytics, Information Security",
    level: "e.g., Associate, Professional, CEFR B2",
    result: "e.g., Passed, 92%, Grade A, Band 8.0",
    skills: "e.g., AWS, Terraform, Networking",
    region: "e.g., Global, Indonesia, EU",
    customTypeLabel: "e.g., Internal Corporate Credential",
    customDetails: "Add any fields that do not fit standard certificates.",
    description: "Highlight practical outcomes, projects, or capability gained.",
  },
};

const FORM_SECTIONS = [
  { id: "certificate-type", label: "Type" },
  { id: "certificate-details", label: "Details" },
  { id: "certificate-specifics", label: "Type specifics" },
  { id: "certificate-media", label: "Image" },
  { id: "certificate-notes", label: "Notes" },
];

const TYPE_ICONS: Record<CertificateTypeValue, LucideIcon> = {
  professional: Award,
  technical: Cpu,
  academic: GraduationCap,
  language: Languages,
  compliance: ShieldCheck,
  workshop: ClipboardCheck,
  other: Sparkles,
};

type DynamicFieldKey =
  | "custom_type_label"
  | "specialization"
  | "level"
  | "result"
  | "learning_hours"
  | "skills"
  | "region"
  | "credential_status"
  | "expiry_date"
  | "custom_details";

const DYNAMIC_FIELDS_BY_TYPE: Record<CertificateTypeValue, DynamicFieldKey[]> = {
  professional: ["specialization", "level", "credential_status", "expiry_date", "region", "skills"],
  technical: ["specialization", "level", "result", "learning_hours", "skills", "credential_status"],
  academic: ["specialization", "level", "result", "skills"],
  language: ["specialization", "level", "result", "credential_status", "expiry_date"],
  compliance: ["region", "credential_status", "expiry_date", "result", "skills"],
  workshop: ["specialization", "learning_hours", "result", "skills"],
  other: [
    "custom_type_label",
    "custom_details",
    "specialization",
    "level",
    "result",
    "learning_hours",
    "skills",
    "region",
    "credential_status",
    "expiry_date",
  ],
};

const DEFAULT_FORM_DATA: CertificateBase = {
  title: "",
  certificate_type: "technical",
  custom_type_label: "",
  issuer: "",
  authority: "",
  issue_date: "",
  expiry_date: "",
  credential_status: "active",
  credential_id: "",
  credential_url: "",
  specialization: "",
  level: "",
  result: "",
  learning_hours: undefined,
  skills: "",
  region: "",
  custom_details: "",
  image_url: "",
  description: "",
  display_order: 0,
};

interface CertificateFormProps {
  certificate?: CertificateResponse | null;
  onSave: (certificate: CertificateBase) => void | Promise<void>;
  onCancel: () => void;
}

const CertificateForm: React.FC<CertificateFormProps> = ({ certificate, onSave, onCancel }) => {
  const { toast } = useToast();
  const confirmDialog = useConfirm();
  const [formData, setFormData] = useState<CertificateBase>(DEFAULT_FORM_DATA);
  const [statusMode, setStatusMode] = useState<"auto" | "manual">("auto");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (certificate) {
      const nextData: CertificateBase = {
        title: certificate.title || "",
        certificate_type: certificate.certificate_type || "technical",
        custom_type_label: certificate.custom_type_label || "",
        issuer: certificate.issuer || "",
        authority: certificate.authority || "",
        issue_date: certificate.issue_date || "",
        expiry_date: certificate.expiry_date || "",
        credential_status: certificate.credential_status || "active",
        credential_id: certificate.credential_id || "",
        credential_url: certificate.credential_url || "",
        specialization: certificate.specialization || "",
        level: certificate.level || "",
        result: certificate.result || "",
        learning_hours: certificate.learning_hours,
        skills: certificate.skills || "",
        region: certificate.region || "",
        custom_details: certificate.custom_details || "",
        image_url: certificate.image_url || "",
        description: certificate.description || "",
        display_order: certificate.display_order || 0,
      };

      setFormData(nextData);

      const derivedStatus = deriveCredentialStatus(nextData);
      const hasManualStatus =
        Boolean(certificate.credential_status) && certificate.credential_status !== derivedStatus;
      setStatusMode(hasManualStatus ? "manual" : "auto");
    } else {
      setFormData(DEFAULT_FORM_DATA);
      setStatusMode("auto");
    }
  }, [certificate]);

  const autoStatus = useMemo(
    () =>
      deriveCredentialStatus({
        issue_date: formData.issue_date,
        expiry_date: formData.expiry_date,
      }),
    [formData.issue_date, formData.expiry_date]
  );

  useEffect(() => {
    if (statusMode !== "auto") {
      return;
    }

    setFormData((prev) => {
      if (prev.credential_status === autoStatus) {
        return prev;
      }

      return {
        ...prev,
        credential_status: autoStatus,
      };
    });
  }, [autoStatus, statusMode]);

  const certificateTypeMeta = getCertificateTypeMeta(formData.certificate_type);
  const importantFieldLabels = useMemo(
    () => getImportantFieldLabels(formData.certificate_type),
    [formData.certificate_type]
  );
  const dynamicFields = useMemo(() => {
    const type = certificateTypeMeta.value;
    return DYNAMIC_FIELDS_BY_TYPE[type] || DYNAMIC_FIELDS_BY_TYPE.other;
  }, [certificateTypeMeta.value]);

  const clearError = (field: string) => {
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { id, value, type } = e.target;
    setDirty(true);

    let nextValue: string | number | undefined = value;
    if (id === "learning_hours") {
      nextValue = value === "" ? undefined : Number(value);
    } else if (type === "number") {
      nextValue = Number(value);
    }

    setFormData((prev) => ({
      ...prev,
      [id]: nextValue,
    }));

    clearError(id);

    if (id === "credential_status") {
      setStatusMode("manual");
    }
  };

  const handleTypeSelection = (type: CertificateTypeValue) => {
    setDirty(true);
    setFormData((prev) => ({
      ...prev,
      certificate_type: type,
      custom_type_label: type === "other" ? prev.custom_type_label : "",
    }));
    if (type !== "other") {
      clearError("custom_type_label");
    }
  };

  const toggleStatusMode = () => {
    setDirty(true);
    setStatusMode((prev) => (prev === "auto" ? "manual" : "auto"));
  };

  const renderDynamicField = (field: DynamicFieldKey) => {
    if (field === "custom_details") {
      return (
        <AdminField key={field} id={field} label={copy.fields.customDetails} optional full>
          {({ id, describedBy, invalid }) => (
            <textarea
              id={id}
              aria-describedby={describedBy}
              aria-invalid={invalid}
              value={formData.custom_details || ""}
              onChange={handleChange}
              rows={4}
              placeholder={copy.placeholders.customDetails}
              className={cn(textareaClass, invalid && invalidClass)}
            />
          )}
        </AdminField>
      );
    }

    if (field === "credential_status") {
      return (
        <AdminField
          key={field}
          id={field}
          label={copy.fields.credentialStatus}
          full
          trailing={
            <button
              type="button"
              onClick={toggleStatusMode}
              className="text-xs font-medium text-slate-500 underline-offset-2 transition hover:text-slate-900 hover:underline"
            >
              {statusMode === "auto" ? copy.toggles.toManual : copy.toggles.toAuto}
            </button>
          }
          hint={
            statusMode === "auto"
              ? `Auto status: ${getCredentialStatusLabel(autoStatus)}. ${copy.hints.statusAuto}`
              : "Manual mode is on. The status will not change automatically."
          }
        >
          {({ id, describedBy, invalid }) => (
            <select
              id={id}
              aria-describedby={describedBy}
              aria-invalid={invalid}
              value={statusMode === "auto" ? autoStatus : formData.credential_status || ""}
              onChange={handleChange}
              disabled={statusMode === "auto"}
              className={cn(selectClass, invalid && invalidClass)}
            >
              <option value="">Select status</option>
              {CREDENTIAL_STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          )}
        </AdminField>
      );
    }

    if (field === "skills") {
      return (
        <AdminField key={field} id={field} label={copy.fields.skills} optional hint={copy.hints.skills} full>
          {({ id, describedBy, invalid }) => (
            <input
              id={id}
              aria-describedby={describedBy}
              aria-invalid={invalid}
              value={formData.skills || ""}
              onChange={handleChange}
              placeholder={copy.placeholders.skills}
              className={cn(inputClass, invalid && invalidClass)}
            />
          )}
        </AdminField>
      );
    }

    const isNumberField = field === "learning_hours";
    const fieldLabelMap: Record<
      Exclude<DynamicFieldKey, "credential_status" | "custom_details" | "skills" | "expiry_date">,
      string
    > = {
      custom_type_label: copy.fields.customTypeLabel,
      specialization: copy.fields.specialization,
      level: copy.fields.level,
      result: copy.fields.result,
      learning_hours: copy.fields.learningHours,
      region: copy.fields.region,
    };

    const fieldPlaceholderMap: Record<
      Exclude<DynamicFieldKey, "credential_status" | "custom_details" | "skills" | "expiry_date">,
      string
    > = {
      custom_type_label: copy.placeholders.customTypeLabel,
      specialization: copy.placeholders.specialization,
      level: copy.placeholders.level,
      result: copy.placeholders.result,
      learning_hours: "e.g., 40",
      region: copy.placeholders.region,
    };

    const value = formData[field];

    return (
      <AdminField
        key={field}
        id={field}
        label={fieldLabelMap[field as keyof typeof fieldLabelMap]}
        optional
      >
        {({ id, describedBy, invalid }) => (
          <input
            id={id}
            aria-describedby={describedBy}
            aria-invalid={invalid}
            type={isNumberField ? "number" : "text"}
            value={typeof value === "number" ? value : value || ""}
            onChange={handleChange}
            min={isNumberField ? 0 : undefined}
            placeholder={fieldPlaceholderMap[field as keyof typeof fieldPlaceholderMap]}
            className={cn(inputClass, invalid && invalidClass)}
          />
        )}
      </AdminField>
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;

    const missing: string[] = [];
    if (!formData.title.trim()) {
      missing.push("title");
    }
    if (formData.certificate_type === "other" && !formData.custom_type_label?.trim()) {
      missing.push("custom_type_label");
    }

    if (missing.length > 0) {
      const labels: Record<string, string> = {
        title: "Title",
        custom_type_label: "Custom type label",
      };
      setFieldErrors(
        missing.reduce<Record<string, string>>((acc, field) => {
          acc[field] = `${labels[field] ?? field} is required.`;
          return acc;
        }, {})
      );
      toast({
        title: `${missing.length} ${missing.length === 1 ? "field needs" : "fields need"} attention`,
        description: `Please complete: ${missing.map((field) => labels[field] ?? field).join(", ")}.`,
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

    const payload: CertificateBase = {
      ...formData,
      credential_status:
        statusMode === "auto" ? autoStatus : formData.credential_status || autoStatus,
    };

    setIsSaving(true);
    try {
      await onSave(payload);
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
      title={certificate ? copy.editTitle : copy.addTitle}
      description={copy.description}
      onClose={onCancel}
      size="lg"
      sections={FORM_SECTIONS}
      dirty={dirty && !isSaving}
      footer={
        <>
          <button
            type="button"
            onClick={handleCancel}
            disabled={isSaving}
            className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition hover:text-slate-900 disabled:opacity-50"
          >
            {copy.actions.cancel}
          </button>
          <button
            type="submit"
            form="certificate-form"
            disabled={isSaving}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSaving ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                Saving...
              </>
            ) : (
              copy.actions.save
            )}
          </button>
        </>
      }
    >
      <form id="certificate-form" onSubmit={handleSubmit} noValidate className="space-y-8">
        <FormSection
          id="certificate-type"
          title="Certificate type"
          description="Pick the closest match. It selects the most useful fields below."
        >
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {CERTIFICATE_TYPE_OPTIONS.map((option) => {
              const Icon = TYPE_ICONS[option.value];
              const selected = option.value === certificateTypeMeta.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => handleTypeSelection(option.value)}
                  aria-pressed={selected}
                  className={cn(
                    "rounded-lg border p-3 text-left transition",
                    selected
                      ? "border-slate-900 bg-slate-900 text-white"
                      : "border-slate-200 bg-white text-slate-700 hover:border-slate-400"
                  )}
                >
                  <span className="flex items-center gap-2">
                    <Icon className="h-4 w-4" aria-hidden />
                    <span className="text-sm font-semibold">{option.label}</span>
                  </span>
                  <span className={cn("mt-1 block text-xs", selected ? "text-slate-200" : "text-slate-500")}>
                    {option.description}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="mt-3 text-xs text-slate-500">
            Most useful for this type: {importantFieldLabels.join(", ")}.
          </p>
        </FormSection>

        <FormSection id="certificate-details" title="Details">
          <div className="grid grid-cols-1 gap-x-6 gap-y-4 md:grid-cols-2">
            <AdminField id="title" label={copy.fields.title} required error={fieldErrors.title}>
              {({ id, describedBy, invalid }) => (
                <input
                  id={id}
                  aria-describedby={describedBy}
                  aria-invalid={invalid}
                  value={formData.title}
                  onChange={handleChange}
                  placeholder={copy.placeholders.title}
                  className={cn(inputClass, invalid && invalidClass)}
                />
              )}
            </AdminField>

            <AdminField id="issuer" label={copy.fields.issuer} optional hint={copy.hints.issuer}>
              {({ id, describedBy, invalid }) => (
                <input
                  id={id}
                  aria-describedby={describedBy}
                  aria-invalid={invalid}
                  value={formData.issuer || ""}
                  onChange={handleChange}
                  placeholder={copy.placeholders.issuer}
                  className={cn(inputClass, invalid && invalidClass)}
                />
              )}
            </AdminField>

            <AdminField id="authority" label={copy.fields.authority} optional>
              {({ id, describedBy, invalid }) => (
                <input
                  id={id}
                  aria-describedby={describedBy}
                  aria-invalid={invalid}
                  value={formData.authority || ""}
                  onChange={handleChange}
                  placeholder={copy.placeholders.authority}
                  className={cn(inputClass, invalid && invalidClass)}
                />
              )}
            </AdminField>

            <AdminField id="issue_date" label={copy.fields.issueDate} optional hint={copy.hints.issueDate}>
              {({ id, describedBy, invalid }) => (
                <input
                  id={id}
                  aria-describedby={describedBy}
                  aria-invalid={invalid}
                  type="date"
                  value={formData.issue_date || ""}
                  onChange={handleChange}
                  className={cn(inputClass, invalid && invalidClass)}
                />
              )}
            </AdminField>

            <AdminField id="credential_id" label={copy.fields.credentialId} optional>
              {({ id, describedBy, invalid }) => (
                <input
                  id={id}
                  aria-describedby={describedBy}
                  aria-invalid={invalid}
                  value={formData.credential_id || ""}
                  onChange={handleChange}
                  placeholder={copy.placeholders.credentialId}
                  className={cn(inputClass, invalid && invalidClass)}
                />
              )}
            </AdminField>

            <AdminField id="credential_url" label={copy.fields.credentialUrl} optional hint={copy.hints.credentialUrl}>
              {({ id, describedBy, invalid }) => (
                <input
                  id={id}
                  aria-describedby={describedBy}
                  aria-invalid={invalid}
                  value={formData.credential_url || ""}
                  onChange={handleChange}
                  placeholder={copy.placeholders.credentialUrl}
                  className={cn(inputClass, invalid && invalidClass)}
                />
              )}
            </AdminField>
          </div>
        </FormSection>

        <FormSection
          id="certificate-specifics"
          title="Type specifics"
          description="These fields adapt to the certificate type you picked."
        >
          <div className="grid grid-cols-1 gap-x-6 gap-y-4 md:grid-cols-2">
            {dynamicFields.map((field) => {
              if (field === "expiry_date") {
                return (
                  <AdminField
                    key={field}
                    id={field}
                    label={copy.fields.expiryDate}
                    optional
                    hint={copy.hints.expiryDate}
                  >
                    {({ id, describedBy, invalid }) => (
                      <input
                        id={id}
                        aria-describedby={describedBy}
                        aria-invalid={invalid}
                        type="date"
                        value={formData.expiry_date || ""}
                        onChange={handleChange}
                        className={cn(inputClass, invalid && invalidClass)}
                      />
                    )}
                  </AdminField>
                );
              }

              return renderDynamicField(field);
            })}
          </div>
        </FormSection>

        <FormSection id="certificate-media" title="Image">
          <AdminField id="image_url" label="Certificate image" optional full>
            {({ id }) => (
              <ImageMediaField
                id={id}
                label=""
                value={formData.image_url || ""}
                onChange={(nextValue) => {
                  setDirty(true);
                  setFormData((prev) => ({ ...prev, image_url: nextValue }));
                }}
                previewAlt="Certificate preview"
                uploadFolder="certificates"
                previewHint="Use clear, readable images."
              />
            )}
          </AdminField>
        </FormSection>

        <FormSection id="certificate-notes" title="Notes">
          <AdminField id="description" label={copy.fields.description} optional hint={copy.hints.description} full>
            {({ id, describedBy, invalid }) => (
              <textarea
                id={id}
                aria-describedby={describedBy}
                aria-invalid={invalid}
                value={formData.description || ""}
                onChange={handleChange}
                rows={4}
                placeholder={copy.placeholders.description}
                className={cn(textareaClass, invalid && invalidClass)}
              />
            )}
          </AdminField>
        </FormSection>
      </form>
    </AdminModal>
  );
};

export default CertificateForm;
