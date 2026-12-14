"use client";

import { useEffect, useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import type { FieldErrors } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { adminApi, ProfileResponse, ProfileUpdate } from "@/services/api";
import { toDirectDownloadUrl } from "@/utils/googleDrive";
import { saveErrorDescription } from "@/lib/saveError";
import { useToast } from "@/components/ui/toast";
import AdminField from "@/components/admin/form/AdminField";
import FormSection from "@/components/admin/form/FormSection";
import ToggleRow from "@/components/admin/form/ToggleRow";
import {
  inputClass,
  textareaClass,
  selectClass,
  invalidClass,
  fieldLabelClass,
} from "@/components/admin/form/styles";
import ImageMediaField from "@/components/admin/ImageMediaField";
import LoadingAnimation from "@/components/ui/LoadingAnimation";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { FileUp } from "lucide-react";

const copy = {
  subtitle: "These fields power the landing page (hero and about sections).",
  importTitle: "Import from LinkedIn PDF",
  importHint: "Upload a LinkedIn resume PDF to auto-fill the form.",
  importHint2: "Tip: if the PDF is scanned (no selectable text), you will need OCR first.",
  importButton: "Import PDF",
  importing: "Importing...",
  save: "Save changes",
  saving: "Saving...",
  unsaved: "You have unsaved changes",
  discard: "Discard",
  loading: "Loading profile...",
  success: "Profile updated successfully.",
  error: "Failed to update profile. Please try again.",
  importError: "Failed to import the PDF.",
  invalidUrl: "Please enter a valid URL.",
  toggles: {
    enableAvatar: "Show avatar",
    enableAvatarHint: "Turn off to hide the avatar everywhere on the site.",
    enableResume: "Show resume link",
    enableResumeHint: "Turn off to hide the resume button on the landing page.",
    enableCv: "Show CV link",
    enableCvHint: "Turn off to hide the CV button on the landing page.",
  },
  hints: {
    fullName: "Shown as your name across the whole site.",
    headline: "One line under your name on the home page.",
    bio: "A short paragraph about you, shown in the about section of the landing page.",
    location: "Pick a suggestion above, or type any location you want.",
    availability: "Pick a preset for consistency, or choose Custom to type your own.",
    avatar:
      "Use an absolute URL (for example GitHub, Cloudinary or LinkedIn). Square images look best.",
    resume: "Link to your resume PDF or portfolio page.",
    cv: "Link to your CV PDF. Google Drive share links are converted automatically when you save.",
  },
  fields: {
    full_name: "Full name",
    headline: "Headline",
    bio: "Bio",
    location: "Location",
    availability: "Availability",
  },
  placeholders: {
    full_name: "Your full name",
    headline: "Short professional headline",
    bio: "Short bio or summary",
    location: "City, Country",
    availability: "Open for freelance, full-time, etc.",
  },
  preview: {
    title: "Landing preview",
    hint: "A quick preview of how the profile appears on the site.",
    noAvatar: "No avatar",
    viewResume: "View resume",
    viewCv: "View CV",
    emptyName: "Your name",
    emptyHeadline: "Your headline",
    emptyBio: "Your bio",
  },
  ui: {
    chooseSuggestion: "Choose a suggestion",
  },
};

const profileSchema = z.object({
  full_name: z.string().max(200).optional().or(z.literal("")),
  headline: z.string().max(200).optional().or(z.literal("")),
  bio: z.string().max(2000).optional().or(z.literal("")),
  location: z.string().max(200).optional().or(z.literal("")),
  availability: z.string().max(200).optional().or(z.literal("")),
  avatar_url: z.string().url(copy.invalidUrl).optional().or(z.literal("")),
  resume_url: z.string().url(copy.invalidUrl).optional().or(z.literal("")),
  cv_url: z.string().url(copy.invalidUrl).optional().or(z.literal("")),
});

type ProfileFormValues = z.infer<typeof profileSchema>;

const fieldLabels: Record<keyof ProfileFormValues, string> = {
  full_name: "Full name",
  headline: "Headline",
  bio: "Bio",
  location: "Location",
  availability: "Availability",
  avatar_url: "Avatar URL",
  resume_url: "Resume URL",
  cv_url: "CV URL",
};

const fieldOrder: Array<keyof ProfileFormValues> = [
  "full_name",
  "headline",
  "bio",
  "location",
  "availability",
  "avatar_url",
  "resume_url",
  "cv_url",
];

const sectionMenu = [
  { id: "profile-identity", label: "Identity" },
  { id: "profile-location", label: "Location and availability" },
  { id: "profile-photos", label: "Photos" },
  { id: "profile-documents", label: "Documents" },
  { id: "profile-preview", label: "Landing preview" },
];

const normalizeField = (value?: string) => {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
};

const normalizeDownloadUrl = (value?: string) => {
  const normalized = normalizeField(value);
  if (!normalized) {
    return undefined;
  }

  return toDirectDownloadUrl(normalized);
};

const normalizePayload = (values: ProfileFormValues): ProfileUpdate => ({
  full_name: normalizeField(values.full_name),
  headline: normalizeField(values.headline),
  bio: normalizeField(values.bio),
  location: normalizeField(values.location),
  availability: normalizeField(values.availability),
  avatar_url: normalizeField(values.avatar_url),
  resume_url: normalizeDownloadUrl(values.resume_url),
  cv_url: normalizeDownloadUrl(values.cv_url),
});

const toFormValues = (profile: ProfileResponse): ProfileFormValues => ({
  full_name: profile.full_name ?? "",
  headline: profile.headline ?? "",
  bio: profile.bio ?? "",
  location: profile.location ?? "",
  availability: profile.availability ?? "",
  avatar_url: profile.avatar_url ?? "",
  resume_url: profile.resume_url ?? "",
  cv_url: profile.cv_url ?? "",
});

type AvailabilityPresetId = "open" | "freelance" | "collab" | "unavailable" | "custom";

const availabilityPresets: Array<{
  id: AvailabilityPresetId;
  label: string;
  value?: string;
  description: string;
}> = [
  {
    id: "open",
    label: "Open to opportunities",
    value: "Open to opportunities",
    description: "Best default if you are actively looking.",
  },
  {
    id: "freelance",
    label: "Available for freelance",
    value: "Available for freelance",
    description: "Great for short-term or contract work.",
  },
  {
    id: "collab",
    label: "Open to collaboration",
    value: "Open to collaboration",
    description: "Nice for open-source and side projects.",
  },
  {
    id: "unavailable",
    label: "Not currently available",
    value: "Not currently available",
    description: "Signals you are heads-down right now.",
  },
  {
    id: "custom",
    label: "Custom",
    description: "Type any availability text you want.",
  },
];

const locationSuggestions = [
  "Remote",
  "Jakarta, Indonesia",
  "Bandung, Indonesia",
  "Surabaya, Indonesia",
  "Yogyakarta, Indonesia",
  "Singapore",
  "Kuala Lumpur, Malaysia",
];

const matchAvailabilityPreset = (availability: string): AvailabilityPresetId => {
  const normalized = availability.trim();
  if (!normalized) return "custom";
  const match = availabilityPresets.find((p) => p.value === normalized);
  return match?.id ?? "custom";
};

const CharCount = ({ value, max }: { value: string; max: number }) => (
  <span
    className={cn(
      "text-xs tabular-nums",
      value.length > max ? "font-medium text-rose-600" : "text-slate-400"
    )}
  >
    {value.length}/{max}
  </span>
);

const ProfileManagement = () => {
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState<"idle" | "success" | "error">("idle");
  const [importStatus, setImportStatus] = useState<"idle" | "loading" | "error">("idle");
  const [importError, setImportError] = useState<string | null>(null);
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [avatarEnabled, setAvatarEnabled] = useState(true);
  const [resumeEnabled, setResumeEnabled] = useState(true);
  const [cvEnabled, setCvEnabled] = useState(true);
  const [availabilityPreset, setAvailabilityPreset] = useState<AvailabilityPresetId>("custom");
  const [savedValues, setSavedValues] = useState<ProfileFormValues | null>(null);

  const defaultValues = useMemo<ProfileFormValues>(
    () => ({
      full_name: "",
      headline: "",
      bio: "",
      location: "",
      availability: "",
      avatar_url: "",
      resume_url: "",
      cv_url: "",
    }),
    []
  );

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors, isSubmitting, isDirty },
    control,
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues,
    mode: "onBlur",
  });

  const avatarUrl = watch("avatar_url");
  const resumeUrl = watch("resume_url");
  const cvUrl = watch("cv_url");
  const availability = watch("availability");
  const fullName = watch("full_name");
  const headline = watch("headline");
  const bio = watch("bio");
  const location = watch("location");

  const { toast } = useToast();

  // Loads server values as the clean baseline the dirty flag is measured against.
  const applyServerValues = (values: ProfileFormValues) => {
    reset(values);
    setAvatarEnabled(Boolean(values.avatar_url?.trim()));
    setResumeEnabled(Boolean(values.resume_url?.trim()));
    setCvEnabled(Boolean(values.cv_url?.trim()));
    setAvailabilityPreset(matchAvailabilityPreset(values.availability ?? ""));
  };

  useEffect(() => {
    const loadProfile = async () => {
      try {
        const profile = await adminApi.getProfile();
        const values = toFormValues(profile);
        applyServerValues(values);
        setSavedValues(values);
      } catch {
        setStatus("error");
      } finally {
        setLoading(false);
      }
    };

    loadProfile();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reset]);

  const onSubmit = async (values: ProfileFormValues) => {
    setStatus("idle");
    try {
      await adminApi.updateProfile(normalizePayload(values));
      reset(values);
      setSavedValues(values);
      setStatus("success");
      toast({
        title: "Profile saved",
        description: "Your public profile is up to date.",
        variant: "success",
      });
    } catch (error) {
      setStatus("error");
      toast({
        title: "Unable to save profile",
        description: saveErrorDescription(error, copy.error),
        variant: "error",
      });
    }
  };

  // One toast listing every offending field, then scroll to the first one.
  const onInvalid = (formErrors: FieldErrors<ProfileFormValues>) => {
    const offending = fieldOrder.filter((key) => formErrors[key]);
    if (!offending.length) return;
    const labels = offending.map((key) => fieldLabels[key]);
    toast({
      title: `${labels.length} ${labels.length === 1 ? "field needs" : "fields need"} attention`,
      description: labels.join(", "),
      variant: "error",
    });
    const first = document.getElementById(offending[0]);
    first?.scrollIntoView({ behavior: "smooth", block: "center" });
    (first as HTMLElement | null)?.focus();
  };

  const handleImportPdf = async () => {
    if (!pdfFile) return;
    setImportStatus("loading");
    setImportError(null);
    try {
      const result = await adminApi.importProfileFromLinkedInPdf(pdfFile);
      const incoming = result.profile;
      const patch: Partial<ProfileFormValues> = {};
      if (incoming.full_name) patch.full_name = incoming.full_name;
      if (incoming.headline) patch.headline = incoming.headline;
      if (incoming.bio) patch.bio = incoming.bio;
      if (incoming.location) patch.location = incoming.location;
      if (incoming.availability) patch.availability = incoming.availability;
      if (incoming.avatar_url) patch.avatar_url = incoming.avatar_url;
      if (incoming.resume_url) patch.resume_url = incoming.resume_url;
      if (incoming.cv_url) patch.cv_url = incoming.cv_url;
      (Object.keys(patch) as Array<keyof ProfileFormValues>).forEach((key) => {
        const value = patch[key];
        if (value === undefined) return;
        setValue(key, value, { shouldDirty: true, shouldTouch: true });
      });

      const mergedAvailability = patch.availability ?? availability ?? "";
      setAvatarEnabled(Boolean((patch.avatar_url ?? avatarUrl ?? "").trim()));
      setResumeEnabled(Boolean((patch.resume_url ?? resumeUrl ?? "").trim()));
      setCvEnabled(Boolean((patch.cv_url ?? cvUrl ?? "").trim()));
      setAvailabilityPreset(matchAvailabilityPreset(mergedAvailability.toString()));
      setImportStatus("idle");
      setPdfFile(null);
      toast({
        title: "PDF imported",
        description: "Check the fields below, then save to publish the changes.",
        variant: "success",
      });
    } catch (e) {
      const message = e instanceof Error ? e.message : copy.importError;
      setImportError(message || copy.importError);
      setImportStatus("error");
    }
  };

  const applyAvailabilityPreset = (id: AvailabilityPresetId) => {
    setAvailabilityPreset(id);
    const preset = availabilityPresets.find((p) => p.id === id);
    if (preset?.value) {
      setValue("availability", preset.value, { shouldDirty: true, shouldTouch: true });
    }
  };

  const handleAvatarEnabledChange = (next: boolean) => {
    setAvatarEnabled(next);
    if (!next) {
      setValue("avatar_url", "", { shouldDirty: true, shouldTouch: true });
    }
  };

  const handleResumeEnabledChange = (next: boolean) => {
    setResumeEnabled(next);
    if (!next) {
      setValue("resume_url", "", { shouldDirty: true, shouldTouch: true });
    }
  };

  const handleCvEnabledChange = (next: boolean) => {
    setCvEnabled(next);
    if (!next) {
      setValue("cv_url", "", { shouldDirty: true, shouldTouch: true });
    }
  };

  const handleDiscard = () => {
    if (savedValues) {
      applyServerValues(savedValues);
    } else {
      applyServerValues(defaultValues);
    }
    setStatus("idle");
    setImportError(null);
    setPdfFile(null);
  };

  const jumpToSection = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <form onSubmit={handleSubmit(onSubmit, onInvalid)} className="space-y-6 pb-28">
      {loading ? (
        <LoadingAnimation label={copy.loading} size="sm" />
      ) : (
        <>
          {/* Import from LinkedIn PDF */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-slate-600">
                <FileUp className="h-4 w-4" aria-hidden />
              </span>
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-slate-900">{copy.importTitle}</h3>
                <p className="mt-0.5 text-xs text-slate-500">{copy.importHint}</p>
                <p className="text-xs text-slate-500">{copy.importHint2}</p>
              </div>
            </div>

            <div className="mt-3 flex flex-col gap-3 md:flex-row md:items-center">
              <input
                type="file"
                accept="application/pdf"
                onChange={(e) => setPdfFile(e.target.files?.[0] ?? null)}
                className="w-full text-sm text-slate-600 file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-white file:px-3 file:py-2 file:text-sm file:font-medium file:text-slate-700 hover:file:bg-slate-100 md:max-w-md"
                aria-label={copy.importTitle}
              />
              <Button
                type="button"
                variant="outline"
                className="rounded-lg bg-white"
                disabled={!pdfFile || importStatus === "loading"}
                onClick={handleImportPdf}
              >
                {importStatus === "loading" ? copy.importing : copy.importButton}
              </Button>
            </div>

            {importError ? (
              <p className="mt-2 text-xs font-medium text-rose-600" role="alert">
                {importError}
              </p>
            ) : null}
          </div>

          {/* In-page section menu */}
          <nav
            aria-label="Profile sections"
            className="sticky top-4 z-20 flex flex-wrap gap-1.5 rounded-2xl border border-slate-200 bg-white/95 p-1.5 shadow-xs backdrop-blur"
          >
            {sectionMenu.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => jumpToSection(item.id)}
                className="rounded-full px-3.5 py-1.5 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="space-y-8">
            <FormSection
              id="profile-identity"
              title="Identity"
              description="Who you are. These values appear on the landing page."
            >
              <div className="grid grid-cols-1 gap-5">
                <AdminField
                  id="full_name"
                  label={copy.fields.full_name}
                  hint={copy.hints.fullName}
                  error={errors.full_name?.message}
                  trailing={<CharCount value={fullName ?? ""} max={200} />}
                >
                  {({ id, describedBy, invalid }) => (
                    <input
                      id={id}
                      aria-describedby={describedBy}
                      aria-invalid={invalid}
                      className={cn(inputClass, invalid && invalidClass)}
                      placeholder={copy.placeholders.full_name}
                      {...register("full_name")}
                    />
                  )}
                </AdminField>

                <AdminField
                  id="headline"
                  label={copy.fields.headline}
                  hint={copy.hints.headline}
                  error={errors.headline?.message}
                  trailing={<CharCount value={headline ?? ""} max={200} />}
                >
                  {({ id, describedBy, invalid }) => (
                    <input
                      id={id}
                      aria-describedby={describedBy}
                      aria-invalid={invalid}
                      className={cn(inputClass, invalid && invalidClass)}
                      placeholder={copy.placeholders.headline}
                      {...register("headline")}
                    />
                  )}
                </AdminField>

                <AdminField
                  id="bio"
                  label={copy.fields.bio}
                  hint={copy.hints.bio}
                  error={errors.bio?.message}
                  trailing={<CharCount value={bio ?? ""} max={2000} />}
                >
                  {({ id, describedBy, invalid }) => (
                    <textarea
                      id={id}
                      rows={7}
                      aria-describedby={describedBy}
                      aria-invalid={invalid}
                      className={cn(textareaClass, invalid && invalidClass)}
                      placeholder={copy.placeholders.bio}
                      {...register("bio")}
                    />
                  )}
                </AdminField>
              </div>
            </FormSection>

            <FormSection
              id="profile-location"
              title="Location and availability"
              description="Shown together near the top of the landing page."
            >
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                <AdminField
                  id="location"
                  label={copy.fields.location}
                  hint={copy.hints.location}
                  error={errors.location?.message}
                  trailing={<CharCount value={location ?? ""} max={200} />}
                >
                  {({ id, describedBy, invalid }) => (
                    <div className="space-y-2">
                      <Select
                        onValueChange={(value) =>
                          setValue("location", value, {
                            shouldDirty: true,
                            shouldTouch: true,
                          })
                        }
                      >
                        <SelectTrigger aria-label={copy.ui.chooseSuggestion} className={selectClass}>
                          <SelectValue placeholder={copy.ui.chooseSuggestion} />
                        </SelectTrigger>
                        <SelectContent>
                          {locationSuggestions.map((item) => (
                            <SelectItem key={item} value={item}>
                              {item}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <input
                        id={id}
                        aria-describedby={describedBy}
                        aria-invalid={invalid}
                        className={cn(inputClass, invalid && invalidClass)}
                        placeholder={copy.placeholders.location}
                        {...register("location")}
                      />
                    </div>
                  )}
                </AdminField>

                <AdminField
                  id="availability"
                  label={copy.fields.availability}
                  hint={copy.hints.availability}
                  error={errors.availability?.message}
                  trailing={<CharCount value={availability ?? ""} max={200} />}
                >
                  {({ id, describedBy, invalid }) => (
                    <Controller
                      control={control}
                      name="availability"
                      render={({ field }) => (
                        <div className="space-y-3">
                          <RadioGroup
                            value={availabilityPreset}
                            onValueChange={(v) => applyAvailabilityPreset(v as AvailabilityPresetId)}
                          >
                            {availabilityPresets.map((preset) => (
                              <div
                                key={preset.id}
                                className="flex items-start gap-3 rounded-lg border border-slate-200 px-3 py-2.5"
                              >
                                <RadioGroupItem
                                  value={preset.id}
                                  id={`availability-${preset.id}`}
                                  className="mt-0.5"
                                />
                                <div className="grid gap-0.5">
                                  <label
                                    htmlFor={`availability-${preset.id}`}
                                    className={cn(fieldLabelClass, "cursor-pointer")}
                                  >
                                    {preset.label}
                                  </label>
                                  <p className="text-xs text-slate-500">{preset.description}</p>
                                </div>
                              </div>
                            ))}
                          </RadioGroup>

                          <input
                            id={id}
                            aria-describedby={describedBy}
                            aria-invalid={invalid}
                            className={cn(inputClass, invalid && invalidClass)}
                            placeholder={copy.placeholders.availability}
                            value={field.value ?? ""}
                            onChange={(event) => {
                              field.onChange(event);
                              setAvailabilityPreset("custom");
                            }}
                            onBlur={field.onBlur}
                          />
                        </div>
                      )}
                    />
                  )}
                </AdminField>
              </div>
            </FormSection>

            <FormSection
              id="profile-photos"
              title="Photos"
              description="The avatar appears next to your name on the landing page."
            >
              <div className="space-y-4">
                <ToggleRow
                  label={copy.toggles.enableAvatar}
                  description={copy.toggles.enableAvatarHint}
                  checked={avatarEnabled}
                  onChange={handleAvatarEnabledChange}
                />
                {avatarEnabled ? (
                  <div>
                    <ImageMediaField
                      id="avatar_url"
                      label="Avatar image"
                      value={avatarUrl ?? ""}
                      onChange={(nextValue) =>
                        setValue("avatar_url", nextValue, {
                          shouldDirty: true,
                          shouldTouch: true,
                        })
                      }
                      previewAlt="Avatar preview"
                      uploadFolder="profile"
                      previewWidth={80}
                      previewHeight={80}
                      previewTitle="Avatar preview"
                      previewHint="Square images look best."
                      helperText={copy.hints.avatar}
                    />
                    {errors.avatar_url ? (
                      <p role="alert" className="mt-1.5 text-xs font-medium text-rose-600">
                        {errors.avatar_url.message}
                      </p>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </FormSection>

            <FormSection
              id="profile-documents"
              title="Documents"
              description="Resume and CV buttons on the landing page. Links or uploads both work; Google Drive share links are converted on save."
            >
              <div className="space-y-6">
                <div className="space-y-4">
                  <ToggleRow
                    label={copy.toggles.enableResume}
                    description={copy.toggles.enableResumeHint}
                    checked={resumeEnabled}
                    onChange={handleResumeEnabledChange}
                  />
                  {resumeEnabled ? (
                    <div>
                      <ImageMediaField
                        id="resume_url"
                        label="Resume"
                        value={resumeUrl ?? ""}
                        onChange={(nextValue) =>
                          setValue("resume_url", nextValue, {
                            shouldDirty: true,
                            shouldTouch: true,
                          })
                        }
                        previewAlt="Resume preview"
                        uploadFolder="profile/documents"
                        previewWidth={120}
                        previewHeight={60}
                        previewTitle="Resume preview"
                        previewHint="PDF links show the destination URL."
                        helperText={copy.hints.resume}
                      />
                      {errors.resume_url ? (
                        <p role="alert" className="mt-1.5 text-xs font-medium text-rose-600">
                          {errors.resume_url.message}
                        </p>
                      ) : null}
                    </div>
                  ) : null}
                </div>

                <div className="space-y-4">
                  <ToggleRow
                    label={copy.toggles.enableCv}
                    description={copy.toggles.enableCvHint}
                    checked={cvEnabled}
                    onChange={handleCvEnabledChange}
                  />
                  {cvEnabled ? (
                    <div>
                      <ImageMediaField
                        id="cv_url"
                        label="CV"
                        value={cvUrl ?? ""}
                        onChange={(nextValue) =>
                          setValue("cv_url", nextValue, {
                            shouldDirty: true,
                            shouldTouch: true,
                          })
                        }
                        previewAlt="CV preview"
                        uploadFolder="profile/documents"
                        previewWidth={120}
                        previewHeight={60}
                        previewTitle="CV preview"
                        previewHint="PDF links show the destination URL."
                        helperText={copy.hints.cv}
                      />
                      {errors.cv_url ? (
                        <p role="alert" className="mt-1.5 text-xs font-medium text-rose-600">
                          {errors.cv_url.message}
                        </p>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              </div>
            </FormSection>

            <FormSection
              id="profile-preview"
              title="Landing preview"
              description={copy.preview.hint}
            >
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex flex-col gap-4 md:flex-row md:items-start">
                  <div className="shrink-0">
                    {avatarEnabled && avatarUrl?.trim() ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={avatarUrl}
                        alt={fullName?.trim() || copy.preview.emptyName}
                        className="h-20 w-20 rounded-full border border-slate-200 object-cover"
                        loading="lazy"
                      />
                    ) : (
                      <div className="flex h-20 w-20 items-center justify-center rounded-full border border-slate-200 bg-white text-xs text-slate-400">
                        {copy.preview.noAvatar}
                      </div>
                    )}
                  </div>

                  <div className="grid gap-1">
                    <div className="text-lg font-semibold text-slate-900">
                      {fullName?.trim() || copy.preview.emptyName}
                    </div>
                    <div className="text-sm text-slate-500">
                      {headline?.trim() || copy.preview.emptyHeadline}
                    </div>
                    <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                      {location?.trim() ? <span>{location.trim()}</span> : null}
                      {availability?.trim() ? <span>{availability.trim()}</span> : null}
                    </div>
                    <div className="mt-3 max-w-prose text-sm text-slate-700">
                      {bio?.trim() || copy.preview.emptyBio}
                    </div>

                    {resumeEnabled && resumeUrl?.trim() ? (
                      <div className="mt-3">
                        <a
                          className="text-sm font-medium text-slate-900 underline underline-offset-4 hover:text-slate-600"
                          href={resumeUrl}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {copy.preview.viewResume}
                        </a>
                      </div>
                    ) : null}

                    {cvEnabled && cvUrl?.trim() ? (
                      <div className="mt-2">
                        <a
                          className="text-sm font-medium text-slate-900 underline underline-offset-4 hover:text-slate-600"
                          href={cvUrl}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {copy.preview.viewCv}
                        </a>
                      </div>
                    ) : null}
                  </div>
                </div>
              </div>
            </FormSection>
          </div>

          <div aria-live="polite" className="text-sm">
            {status === "success" ? <span className="text-emerald-600">{copy.success}</span> : null}
            {status === "error" ? <span className="text-rose-600">{copy.error}</span> : null}
          </div>
        </>
      )}

      {/* Sticky save bar, only while there are unsaved changes */}
      {!loading && isDirty ? (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur">
          <div className="mx-auto flex max-w-4xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between md:px-6">
            <p className="text-sm font-medium text-slate-700">{copy.unsaved}</p>
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={handleDiscard}
                className="text-sm font-medium text-slate-500 transition hover:text-slate-900"
              >
                {copy.discard}
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="h-10 rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSubmitting ? copy.saving : copy.save}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </form>
  );
};

export default ProfileManagement;
