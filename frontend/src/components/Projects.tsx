"use client";

import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import Image from 'next/image';
import { ArrowUpRight, ChevronDown } from 'lucide-react';
import { apiService } from '@/services/api';
import ProjectModal from './ProjectModal';
import ErrorState from '@/components/ui/ErrorState';
import { useApiData } from '@/hooks/useApiData';
import { cn } from '@/lib/utils';

export interface ProjectItem {
  id: number;
  title: string;
  tagline: string;
  description: string;
  github_url: string;
  live_url?: string;
  case_study_url?: string;
  image_url?: string;
  thumbnail_url?: string;
  ui_image_url?: string;
  role: string;
  team_size: number;
  challenges: string;
  solutions: string;
  impact: string;
  is_featured: boolean;
  is_active?: boolean;
  tech_stack?: string[];
  features?: string[];
  images?: { id: number; url: string; caption?: string; kind?: string; display_order?: number }[];
  metrics_users?: string;
  metrics_performance?: string;
  metrics_impact?: string;
  solo_contributions?: string;
  tech_decisions?: string;
}

interface ProjectsProps {
  /** Server-rendered projects (ISR). When present, skips the client fetch. */
  initialProjects?: ProjectItem[] | null;
}

type ProjectImage = NonNullable<ProjectItem['images']>[number];

/**
 * A URL is only shown as media when it points at a real asset. Placeholder
 * paths, data URLs and empty values render as a text-led row instead.
 */
function isUsableImage(url: string | null | undefined): url is string {
  if (!url) return false;
  const value = url.trim();
  if (!value) return false;
  if (value.startsWith('data:')) return false;
  if (value.toLowerCase().includes('placeholder')) return false;
  return true;
}

function getMainImageUrl(project: ProjectItem): string | null {
  const candidates = [project.thumbnail_url, project.image_url, project.ui_image_url];
  for (const candidate of candidates) {
    if (isUsableImage(candidate)) return candidate;
  }
  return null;
}

function getExtraImages(project: ProjectItem, mainImageUrl: string | null): ProjectImage[] {
  return (project.images ?? [])
    .filter((image) => isUsableImage(image.url) && image.url !== mainImageUrl)
    .slice()
    .sort((a, b) => (a.display_order ?? 0) - (b.display_order ?? 0));
}

function hasCaseStudyContent(project: ProjectItem): boolean {
  return [project.description, project.challenges, project.solutions, project.impact].some(
    (value) => typeof value === 'string' && value.trim().length > 0
  );
}

function teamLabel(teamSize: number): string {
  if (!teamSize || teamSize <= 1) return 'Solo';
  return `${teamSize} people`;
}

function RowLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1 font-medium text-zinc-900 underline decoration-zinc-300 underline-offset-4 transition-colors hover:decoration-zinc-900"
    >
      {children}
      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
    </a>
  );
}

function CaseBlock({ title, body }: { title: string; body?: string }) {
  if (!body || !body.trim()) return null;
  return (
    <div>
      <h4 className="text-sm font-semibold text-zinc-900">{title}</h4>
      <p className="mt-1.5 max-w-[65ch] text-sm leading-relaxed text-zinc-600">{body}</p>
    </div>
  );
}

function FilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'rounded-full px-4 py-1.5 text-sm font-medium transition-colors',
        active
          ? 'bg-zinc-900 text-white hover:bg-zinc-800'
          : 'border border-zinc-200 bg-white text-zinc-600 hover:border-zinc-300 hover:text-zinc-900'
      )}
    >
      {children}
    </button>
  );
}

function ProjectsSkeleton() {
  return (
    <div className="divide-y divide-zinc-200 border-y border-zinc-200" aria-hidden="true">
      {[0, 1].map((row) => {
        const mediaOnLeft = row % 2 === 0;
        return (
          <div
            key={row}
            className="grid grid-cols-1 gap-8 py-10 md:grid-cols-5 md:gap-10 lg:gap-14"
          >
            <div
              className={cn(
                'aspect-[16/10] animate-pulse rounded-2xl bg-zinc-100 md:col-span-3',
                mediaOnLeft ? '' : 'md:order-2'
              )}
            />
            <div className={cn('w-full space-y-4 py-1 md:col-span-2', mediaOnLeft ? '' : 'md:order-1')}>
              <div className="h-3 w-16 animate-pulse rounded bg-zinc-100" />
              <div className="h-7 w-3/4 animate-pulse rounded bg-zinc-100" />
              <div className="h-4 w-full max-w-[36ch] animate-pulse rounded bg-zinc-100" />
              <div className="h-4 w-1/2 animate-pulse rounded bg-zinc-100" />
              <div className="h-4 w-24 animate-pulse rounded bg-zinc-100" />
            </div>
          </div>
        );
      })}
    </div>
  );
}

interface ProjectRowProps {
  project: ProjectItem;
  index: number;
  caseOpen: boolean;
  onToggleCase: () => void;
  onOpenDetails: () => void;
}

function ProjectRow({ project, index, caseOpen, onToggleCase, onOpenDetails }: ProjectRowProps) {
  const mainImageUrl = getMainImageUrl(project);
  const extraImages = getExtraImages(project, mainImageUrl);
  const showCaseToggle = hasCaseStudyContent(project);
  const mediaOnLeft = index % 2 === 0;
  const panelId = `project-case-panel-${project.id}`;

  return (
    <motion.article
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      className="py-10 md:py-14"
    >
      <div className="grid grid-cols-1 gap-8 md:grid-cols-5 md:gap-10 lg:gap-14">
        {mainImageUrl ? (
          <div className={cn('md:col-span-3', mediaOnLeft ? '' : 'md:order-2')}>
            <div className="relative aspect-[16/10] overflow-hidden rounded-2xl border border-zinc-200 bg-zinc-100">
              <Image
                src={mainImageUrl}
                alt={`${project.title} interface`}
                fill
                sizes="(max-width: 768px) 100vw, 60vw"
                className="object-cover"
              />
            </div>
          </div>
        ) : null}

        <div
          className={cn(
            mainImageUrl ? 'md:col-span-2' : 'md:col-span-5',
            mainImageUrl && !mediaOnLeft ? 'md:order-1' : ''
          )}
        >
          {project.is_active && (
            <p className="text-sm font-medium text-emerald-600">Active</p>
          )}
          <h3
            className={cn(
              // Without an image the title carries the row, so it is set larger.
              mainImageUrl ? 'text-2xl font-semibold tracking-tight text-zinc-900 md:text-3xl' : 'text-3xl font-semibold tracking-tight text-zinc-900 md:text-5xl',
              project.is_active && 'mt-1.5'
            )}
          >
            {project.title}
          </h3>
          {project.tagline && project.tagline.trim() ? (
            <p className="mt-3 max-w-[60ch] text-base leading-relaxed text-zinc-600">
              {project.tagline}
            </p>
          ) : null}

          {(project.role.trim() || project.team_size > 0) && (
            <dl className="mt-6 space-y-1.5 text-sm">
              {project.role.trim() ? (
                <div className="flex flex-wrap gap-x-2">
                  <dt className="text-zinc-500">Role</dt>
                  <dd className="font-medium text-zinc-900">{project.role}</dd>
                </div>
              ) : null}
              {project.team_size > 0 ? (
                <div className="flex flex-wrap gap-x-2">
                  <dt className="text-zinc-500">Team</dt>
                  <dd className="font-medium text-zinc-900">{teamLabel(project.team_size)}</dd>
                </div>
              ) : null}
            </dl>
          )}

          <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
            {project.live_url ? <RowLink href={project.live_url}>Live demo</RowLink> : null}
            {project.github_url ? <RowLink href={project.github_url}>Source</RowLink> : null}
            {project.case_study_url ? (
              <RowLink href={project.case_study_url}>Case study</RowLink>
            ) : null}
            <button
              type="button"
              onClick={onOpenDetails}
              className="inline-flex items-center gap-1 font-medium text-zinc-500 underline decoration-zinc-300 underline-offset-4 transition-colors hover:text-zinc-900 hover:decoration-zinc-900"
            >
              View details
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
            </button>
          </div>

          {showCaseToggle ? (
            <div className="mt-6">
              <button
                type="button"
                onClick={onToggleCase}
                aria-expanded={caseOpen}
                aria-controls={panelId}
                className="inline-flex items-center gap-1.5 rounded-lg text-sm font-semibold text-zinc-900 transition-colors hover:text-zinc-600"
              >
                {caseOpen ? 'Hide the case study' : 'Read the case study'}
                <ChevronDown
                  className={cn('h-4 w-4 transition-transform', caseOpen && 'rotate-180')}
                  aria-hidden
                />
              </button>
              {caseOpen ? (
                <motion.div
                  id={panelId}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                  className="mt-5 space-y-5 border-t border-zinc-200 pt-5"
                >
                  {project.description && project.description.trim() ? (
                    <p className="max-w-[65ch] text-sm leading-relaxed text-zinc-600">
                      {project.description}
                    </p>
                  ) : null}
                  <CaseBlock title="Problem" body={project.challenges} />
                  <CaseBlock title="What I built" body={project.solutions} />
                  <CaseBlock title="Result" body={project.impact} />
                  {extraImages.length > 0 ? (
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                      {extraImages.map((image) => (
                        <div
                          key={image.id}
                          className="relative aspect-[16/10] overflow-hidden rounded-lg border border-zinc-200 bg-zinc-100"
                        >
                          <Image
                            src={image.url}
                            alt={
                              image.caption && image.caption.trim()
                                ? image.caption
                                : `${project.title} additional view`
                            }
                            fill
                            sizes="(max-width: 640px) 50vw, 30vw"
                            className="object-cover"
                          />
                        </div>
                      ))}
                    </div>
                  ) : null}
                </motion.div>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </motion.article>
  );
}

const Projects = ({ initialProjects = null }: ProjectsProps) => {
  // Server-rendered data (ISR) renders instantly; the client fetch only runs
  // when the server could not provide data (initialProjects === null).
  const { data: projectsData, loading, error, retry } = useApiData<ProjectItem[]>(
    () => apiService.getProjects(),
    { enabled: initialProjects === null }
  );
  const projects = useMemo(
    () => projectsData ?? initialProjects ?? [],
    [projectsData, initialProjects]
  );
  const featuredProjects = useMemo(() => projects.filter((p) => p.is_featured), [projects]);
  const [activeTab, setActiveTab] = useState<'all' | 'featured'>('all');
  const [openCaseIds, setOpenCaseIds] = useState<number[]>([]);
  const [selectedProject, setSelectedProject] = useState<ProjectItem | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  // The Featured / All filter only earns its place when there is something to
  // filter: more than one project and at least one of them featured.
  const showFilter = projects.length > 1 && featuredProjects.length > 0;
  const displayProjects =
    showFilter && activeTab === 'featured' ? featuredProjects : projects;

  const toggleCase = (projectId: number) => {
    setOpenCaseIds((current) =>
      current.includes(projectId)
        ? current.filter((id) => id !== projectId)
        : [...current, projectId]
    );
  };

  const openDetails = (project: ProjectItem) => {
    setSelectedProject(project);
    setIsModalOpen(true);
  };

  const closeDetails = () => {
    setIsModalOpen(false);
    setSelectedProject(null);
  };

  return (
    <section id="projects" className="relative bg-white py-24 md:py-32">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="mb-10 md:mb-14"
        >
          <h2 className="text-3xl font-semibold tracking-tight text-zinc-900 md:text-5xl">
            Projects
          </h2>
          <p className="mt-4 max-w-[60ch] text-base leading-relaxed text-zinc-600">
            A running log of what I have shipped, with the role I played, the team behind it, and
            what each build did.
          </p>
        </motion.div>

        {loading ? (
          <>
            <p className="sr-only" role="status">
              Loading projects
            </p>
            <ProjectsSkeleton />
          </>
        ) : error ? (
          <ErrorState title="Projects couldn't load" message={error} onRetry={retry} />
        ) : projects.length === 0 ? (
          <p className="border-y border-zinc-200 py-16 text-sm text-zinc-500">
            No projects to show yet. New work lands here as it ships.
          </p>
        ) : (
          <>
            {showFilter ? (
              <div className="mb-8 flex flex-wrap gap-2" role="group" aria-label="Filter projects">
                <FilterChip active={activeTab === 'featured'} onClick={() => setActiveTab('featured')}>
                  Featured
                </FilterChip>
                <FilterChip active={activeTab === 'all'} onClick={() => setActiveTab('all')}>
                  All
                </FilterChip>
              </div>
            ) : null}

            <div className="divide-y divide-zinc-200 border-y border-zinc-200">
              {displayProjects.map((project, index) => (
                <ProjectRow
                  key={project.id}
                  project={project}
                  index={index}
                  caseOpen={openCaseIds.includes(project.id)}
                  onToggleCase={() => toggleCase(project.id)}
                  onOpenDetails={() => openDetails(project)}
                />
              ))}
            </div>
          </>
        )}
      </div>

      {selectedProject ? (
        <ProjectModal open={isModalOpen} onClose={closeDetails} project={selectedProject} />
      ) : null}
    </section>
  );
};

export default Projects;
