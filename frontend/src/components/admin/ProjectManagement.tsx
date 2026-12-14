"use client";

import { deleteConfirmation, useConfirm } from "@/components/admin/ConfirmProvider";
import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import ProjectForm from "./ProjectForm";
import { useAdminStore } from "@/store/adminStore";
import { GripVertical, Plus, Search } from "lucide-react";
import Tooltip from "@/components/ui/tooltip";
import { useToast } from "@/components/ui/toast";
import { inputClass } from "@/components/admin/form/styles";
import { adminApi, ProjectBase, ProjectImageResponse, ProjectResponse } from "@/services/api";
import { saveErrorDescription } from "@/lib/saveError";

type ProjectImageDraft = {
  id?: number;
  url: string;
  kind?: string;
  caption?: string;
  display_order?: number;
};

const toDraftImage = (img: ProjectImageResponse): ProjectImageDraft => ({
  id: img.id,
  url: img.url,
  kind: img.kind ?? undefined,
  caption: img.caption ?? undefined,
  display_order: img.display_order ?? undefined,
});

const copy = {
  title: "Projects",
  subtitle: "Your work in the order it appears on the projects page.",
  add: "Add project",
  searchPlaceholder: "Search projects and roles",
};

const primaryButtonClass =
  "inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white transition hover:bg-slate-800";

const editTextButtonClass =
  "rounded-lg px-2 py-1 text-sm font-medium text-slate-600 transition hover:text-slate-900";

const deleteTextButtonClass =
  "rounded-lg px-2 py-1 text-sm font-medium text-slate-500 transition hover:text-rose-600";

const ProjectManagement = () => {
  const { projects, fetchProjects, createProject, updateProject, deleteProject } = useAdminStore();
  const { toast } = useToast();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedProject, setSelectedProject] = useState<ProjectResponse | null>(null);
  const [projectImages, setProjectImages] = useState<ProjectImageDraft[]>([]);
  const [orderedProjects, setOrderedProjects] = useState<ProjectResponse[]>([]);
  const [draggedId, setDraggedId] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  const loadProjects = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    await fetchProjects();
    const storeError = useAdminStore.getState().error;
    setLoadError(storeError === "Failed to fetch projects" ? "Couldn't load projects." : null);
    setIsLoading(false);
  }, [fetchProjects]);

  useEffect(() => {
    void loadProjects();
  }, [loadProjects]);

  useEffect(() => {
    setOrderedProjects(projects);
  }, [projects]);

  const openAddForm = () => {
    setSelectedProject(null);
    setProjectImages([]);
    setIsModalOpen(true);
  };

  const handleSaveProject = async (projectData: ProjectBase, images: ProjectImageDraft[]) => {
    try {
      if (selectedProject) {
        const updated = await updateProject(selectedProject.id, projectData);

        const existingIds = new Set(
          projectImages
            .filter((img): img is ProjectImageDraft & { id: number } => typeof img.id === "number")
            .map((img) => img.id)
        );
        const nextIds = new Set(
          images
            .filter((img): img is ProjectImageDraft & { id: number } => typeof img.id === "number")
            .map((img) => img.id)
        );

        const toDelete = [...existingIds].filter((id) => !nextIds.has(id));
        const toUpdate = images.filter((img): img is ProjectImageDraft & { id: number } => typeof img.id === "number");
        const toCreate = images.filter((img) => !img.id);

        await Promise.all(
          toDelete.map((id) => adminApi.deleteProjectImage(selectedProject.id, id))
        );

        await Promise.all(
          toUpdate.map((img) =>
            adminApi.updateProjectImage(selectedProject.id, img.id!, {
              url: img.url,
              kind: img.kind,
              caption: img.caption,
              display_order: img.display_order,
            })
          )
        );

        await Promise.all(
          toCreate.map((img) =>
            adminApi.createProjectImage(selectedProject.id, {
              url: img.url,
              kind: img.kind,
              caption: img.caption,
              display_order: img.display_order,
            })
          )
        );

        setProjectImages([]);
        setSelectedProject(updated);
        toast({
          title: "Project updated",
          description: "Your project details were saved successfully.",
          variant: "success",
        });
      } else {
        const created = await createProject({
          ...projectData,
          display_order: orderedProjects.length,
        });
        await Promise.all(
          images.map((img) =>
            adminApi.createProjectImage(created.id, {
              url: img.url,
              kind: img.kind,
              caption: img.caption,
              display_order: img.display_order,
            })
          )
        );
        toast({
          title: "Project created",
          description: "New project added to your portfolio.",
          variant: "success",
        });
      }
      setIsModalOpen(false);
      setSelectedProject(null);
    } catch (error) {
      console.error("Failed to save project:", error);
      toast({
        title: "Unable to save project",
        description: saveErrorDescription(error),
        variant: "error",
      });
    }
  };

  const confirmDialog = useConfirm();

  const handleDeleteProject = async (id: number) => {
    if (await confirmDialog(deleteConfirmation("project"))) {
      try {
        await deleteProject(id);
        toast({
          title: "Project deleted",
          description: "The project has been removed.",
          variant: "success",
        });
      } catch (error) {
        console.error("Failed to delete project:", error);
        toast({
          title: "Unable to delete project",
          description: "Please try again in a moment.",
          variant: "error",
        });
      }
    }
  };

  const persistOrder = async (nextItems: ProjectResponse[]) => {
    setOrderedProjects(nextItems);
    try {
      await Promise.all(
        nextItems.map((item, index) => updateProject(item.id, { display_order: index }))
      );
      toast({
        title: "Project order updated",
        description: "Display order has been saved.",
        variant: "success",
      });
    } catch (error) {
      console.error("Failed to reorder projects", error);
      toast({
        title: "Unable to reorder projects",
        description: "Please try again.",
        variant: "error",
      });
    }
  };

  const handleDrop = (targetId: number) => {
    if (draggedId === null || draggedId === targetId) return;
    const currentIndex = orderedProjects.findIndex((item) => item.id === draggedId);
    const targetIndex = orderedProjects.findIndex((item) => item.id === targetId);
    if (currentIndex === -1 || targetIndex === -1) return;
    const next = [...orderedProjects];
    const [moved] = next.splice(currentIndex, 1);
    next.splice(targetIndex, 0, moved);
    persistOrder(next).catch(() => null);
    setDraggedId(null);
  };

  const normalizedQuery = query.trim().toLowerCase();
  const visibleProjects = normalizedQuery
    ? orderedProjects.filter((project) =>
        `${project.title} ${project.role}`.toLowerCase().includes(normalizedQuery)
      )
    : orderedProjects;

  const renderRow = (project: ProjectResponse) => (
    <li
      key={project.id}
      className="flex items-center gap-3 px-5 py-3"
      draggable={!normalizedQuery}
      onDragStart={() => setDraggedId(project.id)}
      onDragOver={(event) => event.preventDefault()}
      onDrop={() => handleDrop(project.id)}
    >
      {!normalizedQuery ? (
        <Tooltip content="Drag to reorder">
          <span className="cursor-grab text-slate-300">
            <GripVertical className="h-4 w-4" aria-hidden />
          </span>
        </Tooltip>
      ) : null}
      {project.thumbnail_url || project.image_url ? (
        <Image
          src={project.thumbnail_url || project.image_url || "/placeholder.png"}
          alt={project.title}
          width={56}
          height={40}
          unoptimized
          className="h-10 w-14 rounded-lg object-cover"
        />
      ) : (
        <span className="flex h-10 w-14 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-sm font-semibold text-slate-500">
          {(project.title || "?").slice(0, 1).toUpperCase()}
        </span>
      )}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="truncate text-sm font-medium text-slate-900">{project.title}</p>
          {project.is_featured ? (
            <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
              Featured
            </span>
          ) : null}
          {project.is_active ? (
            <span className="inline-flex items-center rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
              Active
            </span>
          ) : null}
        </div>
        <p className="mt-0.5 truncate text-xs text-slate-500">{project.role}</p>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <button
          type="button"
          className={editTextButtonClass}
          onClick={() => {
            setSelectedProject(project);
            adminApi
              .getProjectImages(project.id)
              .then((images) => setProjectImages(images.map(toDraftImage)))
              .catch(() => setProjectImages([]));
            setIsModalOpen(true);
          }}
        >
          Edit
        </button>
        <button type="button" className={deleteTextButtonClass} onClick={() => handleDeleteProject(project.id)}>
          Delete
        </button>
      </div>
    </li>
  );

  return (
    <section className="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-slate-900">{copy.title}</h2>
          <p className="mt-0.5 text-sm text-slate-500">{copy.subtitle}</p>
        </div>
        <button type="button" className={primaryButtonClass} onClick={openAddForm}>
          <Plus className="h-4 w-4" aria-hidden />
          {copy.add}
        </button>
      </div>

      {orderedProjects.length > 6 ? (
        <div className="px-5 pb-4">
          <div className="relative max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={copy.searchPlaceholder}
              aria-label={copy.searchPlaceholder}
              className={`${inputClass} h-9 pl-9`}
            />
          </div>
        </div>
      ) : null}

      <div className="border-t border-slate-100">
        {isLoading ? (
          <div className="space-y-4 px-5 py-4" aria-hidden>
            {[0, 1, 2].map((row) => (
              <div key={row} className="flex items-center gap-3">
                <div className="h-10 w-14 animate-pulse rounded-lg bg-slate-100" />
                <div className="flex-1 space-y-2">
                  <div className="h-3.5 w-1/3 animate-pulse rounded bg-slate-100" />
                  <div className="h-3 w-1/4 animate-pulse rounded bg-slate-100" />
                </div>
              </div>
            ))}
          </div>
        ) : loadError ? (
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
            <p className="text-sm text-slate-600">{loadError} Check your connection and try again.</p>
            <button
              type="button"
              onClick={() => void loadProjects()}
              className="rounded-lg text-sm font-semibold text-slate-900 underline-offset-2 transition hover:underline"
            >
              Retry
            </button>
          </div>
        ) : orderedProjects.length === 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-6">
            <p className="text-sm text-slate-500">No projects yet. Add your first project to get started.</p>
            <button
              type="button"
              onClick={openAddForm}
              className="rounded-lg text-sm font-semibold text-slate-900 underline-offset-2 transition hover:underline"
            >
              {copy.add}
            </button>
          </div>
        ) : visibleProjects.length === 0 ? (
          <p className="px-5 py-4 text-sm text-slate-500">No projects match &ldquo;{query.trim()}&rdquo;.</p>
        ) : (
          <ul className="divide-y divide-slate-100">{visibleProjects.map(renderRow)}</ul>
        )}
      </div>

      {isModalOpen && (
        <ProjectForm
          project={selectedProject}
          images={projectImages}
          onSave={handleSaveProject}
          onCancel={() => {
            setIsModalOpen(false);
            setSelectedProject(null);
            setProjectImages([]);
          }}
        />
      )}
    </section>
  );
};

export default ProjectManagement;
