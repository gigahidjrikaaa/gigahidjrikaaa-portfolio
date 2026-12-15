"use client";
import { useState, useEffect } from "react";
import { Loader2 } from "lucide-react";
import AdminModal from "@/components/admin/AdminModal";
import ImageMediaField from "@/components/admin/ImageMediaField";
import UrlPreviewCapture from "@/components/admin/UrlPreviewCapture";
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
import { ProjectBase, ProjectResponse } from "@/services/api";
import ImportFromUrl from "@/components/admin/ImportFromUrl";
import { openMediaLibrary } from "@/lib/cloudinaryWidget";
import { openGoogleDrivePicker } from "@/lib/googleDrivePicker";

type ProjectImageDraft = {
  id?: number;
  url: string;
  kind?: string;
  caption?: string;
  display_order?: number;
};

interface ProjectFormProps {
  project?: ProjectResponse | null;
  images?: ProjectImageDraft[];
  onSave: (project: ProjectBase, images: ProjectImageDraft[]) => void | Promise<void>;
  onCancel: () => void;
}

const roleOptions = [
  "Full-Stack Developer",
  "Frontend Developer",
  "Backend Developer",
  "UI/UX Designer",
  "Product Designer",
  "AI Engineer",
  "Tech Lead",
  "Other",
];

const FORM_SECTIONS = [
  { id: "project-basics", label: "Basics" },
  { id: "project-links", label: "Links" },
  { id: "project-work", label: "The work" },
  { id: "project-images", label: "Images" },
  { id: "project-visibility", label: "Visibility" },
];

const secondaryButtonClass =
  "inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 transition hover:border-slate-400";

const ProjectForm: React.FC<ProjectFormProps> = ({ project, images = [], onSave, onCancel }) => {
  const teamSizeOptions = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 15, 20];
  const { toast } = useToast();
  const confirmDialog = useConfirm();
  const [formData, setFormData] = useState<ProjectBase>({
    title: "",
    tagline: "",
    description: "",
    github_url: "",
    live_url: "",
    case_study_url: "",
    role: "",
    team_size: 0,
    challenges: "",
    solutions: "",
    impact: "",
    image_url: "",
    thumbnail_url: "",
    ui_image_url: "",
    is_featured: false,
    is_active: false,
    display_order: 0,
  });
  const [rolePreset, setRolePreset] = useState("");
  const [roleCustom, setRoleCustom] = useState("");
  const [projectImages, setProjectImages] = useState<ProjectImageDraft[]>(images);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME || "";
  const cloudApiKey = process.env.NEXT_PUBLIC_CLOUDINARY_API_KEY || "";
  const googleClientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || "";
  const googleApiKey = process.env.NEXT_PUBLIC_GOOGLE_API_KEY || "";

  useEffect(() => {
    if (project) {
      const preset = roleOptions.includes(project.role) ? project.role : "Other";
      setFormData({
        title: project.title || "",
        tagline: project.tagline || "",
        description: project.description || "",
        github_url: project.github_url || "",
        live_url: project.live_url || "",
        case_study_url: project.case_study_url || "",
        role: project.role || "",
        team_size: project.team_size || 0,
        challenges: project.challenges || "",
        solutions: project.solutions || "",
        impact: project.impact || "",
        image_url: project.image_url || "",
        thumbnail_url: project.thumbnail_url || "",
        ui_image_url: project.ui_image_url || "",
        is_featured: project.is_featured || false,
        is_active: project.is_active || false,
        display_order: project.display_order || 0,
      });
      setRolePreset(preset);
      setRoleCustom(preset === "Other" ? project.role || "" : "");
      setFieldErrors({});
    }
  }, [project]);

  useEffect(() => {
    setProjectImages(images);
  }, [images]);

  const clearError = (field: string) => {
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { id, value, type } = e.target;
    setDirty(true);
    setFormData((prev: ProjectBase) => ({
      ...prev,
      [id]: type === "number" ? Number(value) : value,
    }));
    clearError(id);
  };

  const getMissingRequiredFields = () => {
    const missing: string[] = [];

    if (!formData.title.trim()) missing.push("title");
    if (!formData.tagline.trim()) missing.push("tagline");
    if (!formData.description.trim()) missing.push("description");
    if (!formData.github_url.trim()) missing.push("github_url");

    if (rolePreset === "Other") {
      if (!roleCustom.trim()) {
        missing.push("role_custom");
      }
    } else if (!formData.role.trim()) {
      missing.push("role");
    }

    if (!formData.team_size || formData.team_size <= 0) missing.push("team_size");
    if (!formData.challenges.trim()) missing.push("challenges");
    if (!formData.solutions.trim()) missing.push("solutions");
    if (!formData.impact.trim()) missing.push("impact");

    return missing;
  };

  const requiredFieldLabels: Record<string, string> = {
    title: "Title",
    tagline: "Tagline",
    description: "Description",
    github_url: "GitHub URL",
    role: "Role",
    role_custom: "Custom role",
    team_size: "Team size",
    challenges: "Challenges",
    solutions: "Solutions",
    impact: "Impact",
  };

  const handleFeaturedToggle = (checked: boolean) => {
    setDirty(true);
    setFormData((prev: ProjectBase) => ({
      ...prev,
      is_featured: checked,
    }));
  };

  const handleActiveToggle = (checked: boolean) => {
    setDirty(true);
    setFormData((prev: ProjectBase) => ({
      ...prev,
      is_active: checked,
    }));
  };

  const handleRolePresetChange = (value: string) => {
    setDirty(true);
    setRolePreset(value);
    if (value !== "Other") {
      setFormData((prev) => ({ ...prev, role: value }));
      setRoleCustom("");
      clearError("role");
      clearError("role_custom");
    } else {
      setFormData((prev) => ({ ...prev, role: roleCustom }));
      clearError("role");
    }
  };

  const openGooglePicker = (onSelect: (url: string) => void) => {
    if (!googleClientId || !googleApiKey) {
      toast({
        title: "Google Drive not connected",
        description: "Set NEXT_PUBLIC_GOOGLE_CLIENT_ID and NEXT_PUBLIC_GOOGLE_API_KEY.",
        variant: "error",
      });
      return;
    }
    void openGoogleDrivePicker({
      clientId: googleClientId,
      apiKey: googleApiKey,
      onPick: onSelect,
      onError: (message) =>
        toast({
          title: "Google Drive error",
          description: message,
          variant: "error",
        }),
    });
  };

  const handleRoleCustomChange = (value: string) => {
    setDirty(true);
    setRoleCustom(value);
    setFormData((prev) => ({ ...prev, role: value }));
    clearError("role_custom");
  };

  const handleTeamSizeChange = (value: number) => {
    setDirty(true);
    setFormData((prev) => ({ ...prev, team_size: value }));
    clearError("team_size");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;

    const missingFields = getMissingRequiredFields();

    if (missingFields.length > 0) {
      setFieldErrors(
        missingFields.reduce<Record<string, string>>((acc, field) => {
          acc[field] = `${requiredFieldLabels[field] ?? field} is required.`;
          return acc;
        }, {})
      );

      toast({
        title: `${missingFields.length} ${missingFields.length === 1 ? "field needs" : "fields need"} attention`,
        description: `Please complete: ${missingFields
          .map((field) => requiredFieldLabels[field] ?? field)
          .join(", ")}.`,
        variant: "error",
      });

      const firstMissing = missingFields[0];
      requestAnimationFrame(() => {
        const target = document.getElementById(firstMissing);
        target?.scrollIntoView({ behavior: "smooth", block: "center" });
        target?.focus();
      });

      return;
    }

    setFieldErrors({});

    const emptyImageIndex = projectImages.findIndex((image) => !image.url.trim());
    if (emptyImageIndex !== -1) {
      toast({
        title: "Gallery image needs a URL",
        description: `Gallery image ${emptyImageIndex + 1} has no image yet. Upload or pick one, or remove the row.`,
        variant: "error",
      });
      requestAnimationFrame(() => {
        const target = document.getElementById(`gallery-image-${emptyImageIndex}`);
        target?.scrollIntoView({ behavior: "smooth", block: "center" });
        target?.focus();
      });
      return;
    }

    const normalizedImages = projectImages.map((image, index) => ({
      ...image,
      display_order: image.display_order ?? index,
    }));
    setIsSaving(true);
    try {
      await onSave(formData, normalizedImages);
    } finally {
      setIsSaving(false);
    }
  };

  const updateImageField = (index: number, key: keyof ProjectImageDraft, value: string | number) => {
    setDirty(true);
    setProjectImages((prev) =>
      prev.map((image, idx) => (idx === index ? { ...image, [key]: value } : image))
    );
  };

  const addImage = () => {
    setDirty(true);
    setProjectImages((prev) => [
      ...prev,
      { url: "", kind: "gallery", caption: "", display_order: prev.length },
    ]);
  };

  const removeImage = (index: number) => {
    setDirty(true);
    setProjectImages((prev) => prev.filter((_, idx) => idx !== index));
  };

  const moveImage = (index: number, direction: -1 | 1) => {
    setDirty(true);
    setProjectImages((prev) => {
      const next = [...prev];
      const targetIndex = index + direction;
      if (targetIndex < 0 || targetIndex >= next.length) return prev;
      [next[index], next[targetIndex]] = [next[targetIndex], next[index]];
      return next;
    });
  };

  const handleDragStart = (index: number) => {
    setDragIndex(index);
  };

  const handleDrop = (index: number) => {
    if (dragIndex === null || dragIndex === index) return;
    setDirty(true);
    setProjectImages((prev) => {
      const next = [...prev];
      const [moved] = next.splice(dragIndex, 1);
      next.splice(index, 0, moved);
      return next;
    });
    setDragIndex(null);
  };

  const openGalleryPicker = async () => {
    if (!cloudName || !cloudApiKey) {
      toast({
        title: "Cloudinary not connected",
        description: "Set NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME and NEXT_PUBLIC_CLOUDINARY_API_KEY.",
        variant: "error",
      });
      return;
    }
    await openMediaLibrary(
      {
        cloud_name: cloudName,
        api_key: cloudApiKey,
        multiple: true,
      },
      (assets) => {
        setDirty(true);
        const mapped = assets.map((asset) => ({
          url: asset.secure_url || asset.url || "",
          caption: "",
          kind: "gallery",
          display_order: projectImages.length,
        }));
        setProjectImages((prev) => [...prev, ...mapped]);
      }
    );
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
      title={project ? "Edit project" : "Add project"}
      description="Keep the key links current. Entries appear on the projects page in the order set on the list page."
      onClose={onCancel}
      size="xl"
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
            Cancel
          </button>
          <button
            type="submit"
            form="project-form"
            disabled={isSaving}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSaving ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                Saving...
              </>
            ) : (
              "Save project"
            )}
          </button>
        </>
      }
    >
      <div className="space-y-8">
        <ImportFromUrl
          contentType="project"
          onImport={(d) => {
            setDirty(true);
            setFormData((prev) => ({
              ...prev,
              title: (d.title as string) || prev.title,
              tagline: (d.tagline as string) || prev.tagline,
              description: (d.description as string) || prev.description,
              github_url: (d.github_url as string) || prev.github_url,
              live_url: (d.live_url as string) || prev.live_url,
              role: (d.role as string) || prev.role,
              challenges: (d.challenges as string) || prev.challenges,
              solutions: (d.solutions as string) || prev.solutions,
              impact: (d.impact as string) || prev.impact,
            }));
          }}
        />

        <form id="project-form" onSubmit={handleSubmit} noValidate className="space-y-8">
          <FormSection id="project-basics" title="Basics">
            <div className="grid grid-cols-1 gap-x-6 gap-y-4 md:grid-cols-2">
              <AdminField id="title" label="Title" required error={fieldErrors.title}>
                {({ id, describedBy, invalid }) => (
                  <input
                    id={id}
                    aria-describedby={describedBy}
                    aria-invalid={invalid}
                    value={formData.title}
                    onChange={handleChange}
                    placeholder="e.g., AI Portfolio Builder"
                    className={cn(inputClass, invalid && invalidClass)}
                  />
                )}
              </AdminField>
              <AdminField
                id="tagline"
                label="Tagline"
                required
                error={fieldErrors.tagline}
                hint="One line that shows under the title on the projects page."
              >
                {({ id, describedBy, invalid }) => (
                  <input
                    id={id}
                    aria-describedby={describedBy}
                    aria-invalid={invalid}
                    value={formData.tagline}
                    onChange={handleChange}
                    placeholder="One-line summary of the project"
                    className={cn(inputClass, invalid && invalidClass)}
                  />
                )}
              </AdminField>
              <AdminField id="description" label="Description" required error={fieldErrors.description} full>
                {({ id, describedBy, invalid }) => (
                  <textarea
                    id={id}
                    aria-describedby={describedBy}
                    aria-invalid={invalid}
                    value={formData.description}
                    onChange={handleChange}
                    rows={4}
                    placeholder="Describe the project goals, scope, and outcome"
                    className={cn(textareaClass, invalid && invalidClass)}
                  />
                )}
              </AdminField>
              <AdminField
                id="role"
                label="Role"
                required
                error={rolePreset === "Other" ? undefined : fieldErrors.role}
                hint="Pick your main role, or choose Other to write your own."
              >
                {({ id, describedBy, invalid }) => (
                  <select
                    id={id}
                    aria-describedby={describedBy}
                    aria-invalid={invalid}
                    value={rolePreset || "Other"}
                    onChange={(e) => handleRolePresetChange(e.target.value)}
                    className={cn(selectClass, invalid && invalidClass)}
                  >
                    {roleOptions.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                )}
              </AdminField>
              {rolePreset === "Other" && (
                <AdminField id="role_custom" label="Custom role" required error={fieldErrors.role_custom}>
                  {({ id, describedBy, invalid }) => (
                    <input
                      id={id}
                      aria-describedby={describedBy}
                      aria-invalid={invalid}
                      value={roleCustom}
                      onChange={(e) => handleRoleCustomChange(e.target.value)}
                      placeholder="e.g., Full-Stack Developer"
                      className={cn(inputClass, invalid && invalidClass)}
                    />
                  )}
                </AdminField>
              )}
              <AdminField
                id="team_size"
                label="Team size"
                required
                error={fieldErrors.team_size}
                hint="How many people worked on this project, including you."
              >
                {({ id, describedBy, invalid }) => (
                  <select
                    id={id}
                    aria-describedby={describedBy}
                    aria-invalid={invalid}
                    value={formData.team_size || ""}
                    onChange={(e) => handleTeamSizeChange(Number(e.target.value))}
                    className={cn(selectClass, invalid && invalidClass)}
                  >
                    <option value="">Select team size</option>
                    {teamSizeOptions.map((size) => (
                      <option key={size} value={size}>
                        {size}
                      </option>
                    ))}
                  </select>
                )}
              </AdminField>
            </div>
          </FormSection>

          <FormSection id="project-links" title="Links">
            <div className="grid grid-cols-1 gap-x-6 gap-y-4 md:grid-cols-2">
              <AdminField id="github_url" label="GitHub URL" required error={fieldErrors.github_url}>
                {({ id, describedBy, invalid }) => (
                  <input
                    id={id}
                    aria-describedby={describedBy}
                    aria-invalid={invalid}
                    type="url"
                    value={formData.github_url}
                    onChange={handleChange}
                    placeholder="https://github.com/username/repo"
                    className={cn(inputClass, invalid && invalidClass)}
                  />
                )}
              </AdminField>
              <AdminField id="live_url" label="Live URL" optional>
                {({ id, describedBy, invalid }) => (
                  <input
                    id={id}
                    aria-describedby={describedBy}
                    aria-invalid={invalid}
                    type="url"
                    value={formData.live_url || ""}
                    onChange={handleChange}
                    placeholder="https://project-demo.com"
                    className={cn(inputClass, invalid && invalidClass)}
                  />
                )}
              </AdminField>
              <AdminField id="case_study_url" label="Case study URL" optional>
                {({ id, describedBy, invalid }) => (
                  <input
                    id={id}
                    aria-describedby={describedBy}
                    aria-invalid={invalid}
                    type="url"
                    value={formData.case_study_url || ""}
                    onChange={handleChange}
                    placeholder="https://yourdomain.com/case-study"
                    className={cn(inputClass, invalid && invalidClass)}
                  />
                )}
              </AdminField>
            </div>
          </FormSection>

          <FormSection
            id="project-work"
            title="The work"
            description="What made this project hard, how you solved it, and what it achieved."
          >
            <div className="space-y-4">
              <AdminField id="challenges" label="Challenges" required error={fieldErrors.challenges} full>
                {({ id, describedBy, invalid }) => (
                  <textarea
                    id={id}
                    aria-describedby={describedBy}
                    aria-invalid={invalid}
                    value={formData.challenges}
                    onChange={handleChange}
                    rows={3}
                    placeholder="Key technical or product challenges"
                    className={cn(textareaClass, invalid && invalidClass)}
                  />
                )}
              </AdminField>
              <AdminField id="solutions" label="Solutions" required error={fieldErrors.solutions} full>
                {({ id, describedBy, invalid }) => (
                  <textarea
                    id={id}
                    aria-describedby={describedBy}
                    aria-invalid={invalid}
                    value={formData.solutions}
                    onChange={handleChange}
                    rows={3}
                    placeholder="How you solved them"
                    className={cn(textareaClass, invalid && invalidClass)}
                  />
                )}
              </AdminField>
              <AdminField
                id="impact"
                label="Impact"
                required
                error={fieldErrors.impact}
                hint="Quantify outcomes such as users, revenue, or performance."
                full
              >
                {({ id, describedBy, invalid }) => (
                  <textarea
                    id={id}
                    aria-describedby={describedBy}
                    aria-invalid={invalid}
                    value={formData.impact}
                    onChange={handleChange}
                    rows={3}
                    placeholder="Quantify outcomes (users, revenue, performance)"
                    className={cn(textareaClass, invalid && invalidClass)}
                  />
                )}
              </AdminField>
            </div>
          </FormSection>

          <FormSection id="project-images" title="Images">
            <UrlPreviewCapture
              liveUrl={formData.live_url || ""}
              onUse={(imageUrl, target) => {
                setDirty(true);
                setFormData((prev) => ({ ...prev, [target]: imageUrl }));
              }}
            />
            <div className="mt-4 grid grid-cols-1 gap-x-6 gap-y-4 md:grid-cols-2">
              <AdminField id="image_url" label="Cover image" optional>
                {({ id }) => (
                  <ImageMediaField
                    id={id}
                    label=""
                    value={formData.image_url || ""}
                    onChange={(nextValue) => {
                      setDirty(true);
                      setFormData((prev) => ({ ...prev, image_url: nextValue }));
                    }}
                    previewAlt="Project"
                    uploadFolder="projects"
                    previewWidth={640}
                    previewHeight={240}
                    previewImageClassName="h-24 w-full rounded-md object-cover"
                    previewHint="Wide screenshots usually look best."
                  />
                )}
              </AdminField>
              <AdminField id="thumbnail_url" label="Thumbnail" optional>
                {({ id }) => (
                  <ImageMediaField
                    id={id}
                    label=""
                    value={formData.thumbnail_url || ""}
                    onChange={(nextValue) => {
                      setDirty(true);
                      setFormData((prev) => ({ ...prev, thumbnail_url: nextValue }));
                    }}
                    previewAlt="Thumbnail"
                    uploadFolder="projects"
                    previewWidth={640}
                    previewHeight={240}
                    previewImageClassName="h-24 w-full rounded-md object-cover"
                    previewHint="Keep enough contrast for smaller card sizes."
                  />
                )}
              </AdminField>
              <AdminField id="ui_image_url" label="UI screenshot" optional full>
                {({ id }) => (
                  <ImageMediaField
                    id={id}
                    label=""
                    value={formData.ui_image_url || ""}
                    onChange={(nextValue) => {
                      setDirty(true);
                      setFormData((prev) => ({ ...prev, ui_image_url: nextValue }));
                    }}
                    previewAlt="UI preview"
                    uploadFolder="projects"
                    previewWidth={640}
                    previewHeight={240}
                    previewImageClassName="h-24 w-full rounded-md object-cover"
                    previewHint="Use interface-focused images for this field."
                  />
                )}
              </AdminField>
            </div>

            <div className="mt-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-medium text-slate-700">Gallery images</p>
                <div className="flex flex-wrap gap-2">
                  <button type="button" className={secondaryButtonClass} onClick={addImage}>
                    Add image
                  </button>
                  <button type="button" className={secondaryButtonClass} onClick={openGalleryPicker}>
                    Pick from Cloudinary
                  </button>
                  <button
                    type="button"
                    className={secondaryButtonClass}
                    onClick={() =>
                      openGooglePicker((url) => {
                        setDirty(true);
                        setProjectImages((prev) => [
                          ...prev,
                          { url, kind: "gallery", caption: "", display_order: prev.length },
                        ]);
                      })
                    }
                  >
                    Pick from Google Drive
                  </button>
                </div>
              </div>

              {projectImages.length === 0 ? (
                <p className="mt-2 text-sm text-slate-500">No gallery images yet.</p>
              ) : (
                <div className="mt-4 space-y-4">
                  {projectImages.map((image, index) => (
                    <div
                      key={`${image.id ?? index}`}
                      className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 p-3 md:grid-cols-5"
                      draggable
                      onDragStart={() => handleDragStart(index)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => handleDrop(index)}
                    >
                      <div className="md:col-span-2">
                        <AdminField id={`gallery-image-${index}`} label="Image" required full>
                          {({ id }) => (
                            <ImageMediaField
                              id={id}
                              label=""
                              value={image.url}
                              onChange={(nextValue) => updateImageField(index, "url", nextValue)}
                              previewAlt={image.caption ?? "Project image"}
                              uploadFolder="projects/gallery"
                              required
                              buttonSize="sm"
                              previewWidth={480}
                              previewHeight={160}
                              previewImageClassName="h-20 w-full rounded-md object-cover"
                              previewHint="Drag cards to reorder gallery images."
                            />
                          )}
                        </AdminField>
                      </div>
                      <AdminField id={`gallery-kind-${index}`} label="Kind" optional>
                        {({ id, describedBy, invalid }) => (
                          <select
                            id={id}
                            aria-describedby={describedBy}
                            aria-invalid={invalid}
                            value={image.kind || "gallery"}
                            onChange={(e) => updateImageField(index, "kind", e.target.value)}
                            className={cn(selectClass, invalid && invalidClass)}
                          >
                            <option value="gallery">Gallery</option>
                            <option value="ui">UI</option>
                            <option value="thumbnail">Thumbnail</option>
                          </select>
                        )}
                      </AdminField>
                      <AdminField id={`gallery-caption-${index}`} label="Caption" optional>
                        {({ id, describedBy, invalid }) => (
                          <input
                            id={id}
                            aria-describedby={describedBy}
                            aria-invalid={invalid}
                            value={image.caption || ""}
                            onChange={(e) => updateImageField(index, "caption", e.target.value)}
                            className={cn(inputClass, invalid && invalidClass)}
                          />
                        )}
                      </AdminField>
                      <div className="space-y-2">
                        <AdminField id={`gallery-order-${index}`} label="Order" optional>
                          {({ id, describedBy, invalid }) => (
                            <input
                              id={id}
                              aria-describedby={describedBy}
                              aria-invalid={invalid}
                              type="number"
                              value={image.display_order ?? index}
                              onChange={(e) => updateImageField(index, "display_order", Number(e.target.value))}
                              className={cn(inputClass, invalid && invalidClass)}
                            />
                          )}
                        </AdminField>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            className={secondaryButtonClass}
                            onClick={() => moveImage(index, -1)}
                          >
                            Up
                          </button>
                          <button
                            type="button"
                            className={secondaryButtonClass}
                            onClick={() => moveImage(index, 1)}
                          >
                            Down
                          </button>
                          <button
                            type="button"
                            onClick={() => removeImage(index)}
                            className="inline-flex h-9 items-center justify-center rounded-lg px-3 text-sm font-medium text-slate-500 transition hover:text-rose-600"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </FormSection>

          <FormSection id="project-visibility" title="Visibility">
            <div className="space-y-3">
              <ToggleRow
                label="Featured project"
                description="Highlights this project in featured sections of the site."
                checked={formData.is_featured}
                onChange={handleFeaturedToggle}
              />
              <ToggleRow
                label="Active"
                description="Shows this project on the public projects page."
                checked={formData.is_active ?? false}
                onChange={handleActiveToggle}
              />
            </div>
          </FormSection>
        </form>
      </div>
    </AdminModal>
  );
};

export default ProjectForm;
