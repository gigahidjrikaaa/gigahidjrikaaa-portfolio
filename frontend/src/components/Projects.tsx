"use client";

import { useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { AnimatePresence, motion, useReducedMotion, useScroll, useTransform, type Variants } from 'framer-motion';
import Image from 'next/image';
import { ArrowUpRight, ChevronDown } from 'lucide-react';
import { apiService } from '@/services/api';
import ProjectModal from './ProjectModal';
import ErrorState from '@/components/ui/ErrorState';
import { useApiData } from '@/hooks/useApiData';
import { cn } from '@/lib/utils';
import SectionBackdrop from '@/components/SectionBackdrop';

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

const EASE = [0.22, 1, 0.36, 1] as const;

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

// The API can return entities ("&amp;"); they must not reach the page as text.
function decodeEntities(raw: string): string {
  return raw
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&nbsp;/g, ' ');
}

/**
 * Case study text arrives as pasted notes: HTML entities, leftover "[cite: 12]"
 * citation markers and "1." / bullet list prefixes. Split it into clean lines.
 */
function textLines(raw?: string | null): string[] {
  if (!raw) return [];
  return decodeEntities(raw)
    .replace(/\s*\[cite:\s*\d+\]/gi, '')
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*(?:\d+[.)]|[-*•])\s+/, '').replace(/\s+/g, ' ').trim())
    .filter((line) => line.length > 0);
}

function RowLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="group/link inline-flex items-center gap-1 font-medium text-zinc-900 underline decoration-zinc-300 underline-offset-4 transition-colors hover:decoration-zinc-900"
    >
      {children}
      <ArrowUpRight
        className="h-3.5 w-3.5 transition-transform duration-300 ease-out group-hover/link:-translate-y-0.5 group-hover/link:translate-x-0.5"
        aria-hidden
      />
    </a>
  );
}

/** Each word rises out of its own mask, left to right. */
function MaskedTitle({ text, className }: { text: string; className?: string }) {
  const reduceMotion = useReducedMotion();
  return (
    <h3 className={cn('font-semibold tracking-tight text-zinc-900', className)}>
      {/* A real space sits between the masks so copied and read text keeps it. */}
      {text.split(/\s+/).map((word, i) => (
        <span key={`${word}-${i}`} className="contents">
        <span
          className="inline-block overflow-hidden pb-[0.14em] -mb-[0.14em] align-bottom"
        >
          <motion.span
            className="inline-block"
            initial={{ y: '110%' }}
            whileInView={{ y: '0%' }}
            viewport={{ once: true }}
            transition={{
              duration: reduceMotion ? 0 : 0.7,
              delay: reduceMotion ? 0 : 0.05 + i * 0.06,
              ease: EASE,
            }}
          >
            {word}
          </motion.span>
        </span>{' '}
        </span>
      ))}
    </h3>
  );
}

const fadeUp: Variants = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0, transition: { duration: 0.55, ease: EASE } },
};

const rowVariants: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.07, delayChildren: 0.05 } },
};

/**
 * Image that is uncovered by a panel sliding away, then drifts slightly
 * slower than the page while it passes through the viewport.
 */
function CaseMedia({ src, alt }: { src: string; alt: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  // The image is 12% taller than its frame, so a 6% drift never shows a gap.
  const y = useTransform(scrollYProgress, [0, 1], ['-6%', '6%']);
  return (
    <div
      ref={ref}
      className="relative aspect-[16/9] overflow-hidden bg-zinc-100"
    >
      <motion.div
        className="absolute inset-x-0 -top-[6%] -bottom-[6%]"
        style={{ y }}
        variants={{
          hidden: { scale: 1.06, opacity: 0.5 },
          show: { scale: 1, opacity: 1, transition: { duration: 1, ease: EASE } },
        }}
      >
        <Image src={src} alt={alt} fill sizes="(max-width: 767px) 100vw, 50vw" className="object-cover" />
      </motion.div>
      <motion.span
        aria-hidden
        className="absolute inset-0 z-10 origin-top bg-zinc-50"
        variants={{
          hidden: { scaleY: 1 },
          show: { scaleY: 0, transition: { duration: 0.9, ease: EASE, delay: 0.15 } },
        }}
      />
    </div>
  );
}

function StatusPill({ active }: { active?: boolean }) {
  if (!active) return null;
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden />
      Active
    </span>
  );
}

function CaseBlock({ title, lines }: { title: string; lines: string[] }) {
  if (lines.length === 0) return null;
  return (
    <div>
      <h4 className="text-sm font-semibold text-zinc-900">{title}</h4>
      {lines.length > 1 ? (
        <ul className="mt-2 space-y-2 text-sm leading-relaxed text-zinc-600">
          {lines.map((line, i) => (
            <li key={i} className="border-l border-zinc-200 pl-3">
              {line}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 max-w-[65ch] text-sm leading-relaxed text-zinc-600">{lines[0]}</p>
      )}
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
        'relative rounded-full px-4 py-1.5 text-sm font-medium transition-colors',
        active ? 'text-white' : 'border border-zinc-200 text-zinc-600 hover:border-zinc-300 hover:text-zinc-900'
      )}
    >
      {active ? (
        <motion.span
          layoutId="project-filter-pill"
          className="absolute inset-0 rounded-full bg-zinc-900"
          transition={{ type: 'spring', stiffness: 420, damping: 34 }}
        />
      ) : null}
      <span className="relative">{children}</span>
    </button>
  );
}

function ProjectsSkeleton() {
  return (
    <div className="grid gap-6 md:grid-cols-2" aria-hidden="true">
      {[0, 1].map((row) => (
        <div key={row} className="overflow-clip rounded-2xl border border-zinc-200 p-6">
          <div className="space-y-4">
            <div className="mb-6 aspect-[16/9] animate-pulse rounded-xl bg-zinc-100" />
            <div className="h-10 w-3/4 animate-pulse rounded bg-zinc-100 md:h-14" />
            <div className="h-4 w-full max-w-[36ch] animate-pulse rounded bg-zinc-100" />
          </div>
          <div className="mt-6 space-y-3 border-t border-zinc-200 pt-4">
            <div className="h-4 w-24 animate-pulse rounded bg-zinc-100" />
            <div className="h-4 w-16 animate-pulse rounded bg-zinc-100" />
            <div className="h-4 w-40 animate-pulse rounded bg-zinc-100" />
          </div>
        </div>
      ))}
    </div>
  );
}

interface ProjectCardProps {
  project: ProjectItem;
  index: number;
  caseOpen: boolean;
  onToggleCase: () => void;
  onOpenDetails: () => void;
}

/**
 * Cover for a project that has no usable image yet: its name set large in
 * the line colour over blueprint lines, so the card still reads as a card.
 */
function TypographicCover({ title }: { title: string }) {
  const lines = Array.from({ length: 18 }, (_, i) => i * 72 - 200);
  return (
    <div className="absolute inset-0 bg-zinc-50" aria-hidden>
      <svg
        className="absolute inset-0 h-full w-full text-zinc-200/60"
        viewBox="0 0 800 450"
        preserveAspectRatio="xMidYMid slice"
        focusable="false"
      >
        {lines.map((x) => (
          <line key={`a${x}`} x1={x} y1={-50} x2={x + 270} y2={500} stroke="currentColor" strokeWidth={1} />
        ))}
        {lines.map((x) => (
          <line key={`b${x}`} x1={x} y1={-50} x2={x - 270} y2={500} stroke="currentColor" strokeWidth={1} />
        ))}
      </svg>
      <span className="absolute inset-x-6 bottom-5 line-clamp-2 text-5xl font-semibold leading-[1.05] tracking-tight text-zinc-300 md:text-6xl">
        {title}
      </span>
      <span className="absolute right-6 top-5 h-10 w-10 rounded-full border-2 border-emerald-300" />
    </div>
  );
}

function ProjectCard({ project, index, caseOpen, onToggleCase, onOpenDetails }: ProjectCardProps) {
  const reduceMotion = useReducedMotion();
  const coverUrl = getMainImageUrl(project);
  const extraImages = getExtraImages(project, coverUrl);
  const showCaseToggle = hasCaseStudyContent(project);
  const panelId = `project-case-panel-${project.id}`;
  const description = textLines(project.description);
  const tech = (project.tech_stack ?? []).map((item) => item.trim()).filter(Boolean).slice(0, 8);
  const role = (project.role ?? '').trim();

  return (
    <motion.article
      variants={rowVariants}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, amount: 0.15 }}
      style={{ transitionDelay: `${index * 0.08}s` }}
    >
      {/* The lift on hover lives on a plain div so it does not fight the reveal's transform. */}
      <div className="group flex h-full flex-col overflow-clip rounded-2xl border border-zinc-200 bg-white transition-[box-shadow,transform] duration-500 ease-out hover:-translate-y-1 hover:shadow-[0_28px_56px_-28px_rgba(24,24,27,0.35)]">
        <motion.div variants={fadeUp} className="relative aspect-[16/9] overflow-hidden bg-zinc-100">
          {coverUrl ? (
            <CaseMedia src={coverUrl} alt={`${project.title} interface`} />
          ) : (
            <TypographicCover title={project.title} />
          )}
          {project.is_active ? (
            <span className="absolute left-4 top-4 z-10">
              <StatusPill active />
            </span>
          ) : null}
        </motion.div>

        <div className="flex flex-1 flex-col p-6 md:p-8">
          <MaskedTitle text={project.title} className="text-2xl md:text-3xl" />

          {project.tagline && project.tagline.trim() ? (
            <motion.p variants={fadeUp} className="mt-3 max-w-[52ch] text-base leading-relaxed text-zinc-600">
              {project.tagline}
            </motion.p>
          ) : null}

          {tech.length > 0 ? (
            <motion.ul variants={fadeUp} className="mt-4 flex flex-wrap gap-1.5">
              {tech.map((item) => (
                <li key={item} className="rounded-full border border-zinc-200 px-2.5 py-0.5 text-xs text-zinc-600">
                  {item}
                </li>
              ))}
            </motion.ul>
          ) : null}

          {role || project.team_size > 0 ? (
            <motion.dl variants={fadeUp} className="mt-6 grid grid-cols-2 gap-4 border-t border-zinc-200 pt-4 text-sm">
              {role ? (
                <div>
                  <dt className="text-zinc-500">Role</dt>
                  <dd className="mt-0.5 font-medium text-zinc-900">{role}</dd>
                </div>
              ) : null}
              {project.team_size > 0 ? (
                <div>
                  <dt className="text-zinc-500">Team</dt>
                  <dd className="mt-0.5 font-medium text-zinc-900">{teamLabel(project.team_size)}</dd>
                </div>
              ) : null}
            </motion.dl>
          ) : null}

          <motion.div variants={fadeUp} className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
            {project.live_url ? <RowLink href={project.live_url}>Live demo</RowLink> : null}
            {project.github_url ? <RowLink href={project.github_url}>Source</RowLink> : null}
            {project.case_study_url ? <RowLink href={project.case_study_url}>Case study</RowLink> : null}
          </motion.div>

          <motion.div variants={fadeUp} className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onOpenDetails}
              className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900/20"
            >
              View details
              <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden />
            </button>
            {showCaseToggle ? (
              <button
                type="button"
                onClick={onToggleCase}
                aria-expanded={caseOpen}
                aria-controls={panelId}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-lg border px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900/20',
                  caseOpen
                    ? 'border-zinc-900 bg-zinc-900 text-white'
                    : 'border-zinc-200 bg-white text-zinc-900 hover:border-zinc-400'
                )}
              >
                {caseOpen ? 'Hide the case study' : 'Read the case study'}
                <ChevronDown
                  className={cn('h-4 w-4 transition-transform duration-300', caseOpen && 'rotate-180')}
                  aria-hidden
                />
              </button>
            ) : null}
          </motion.div>

          {showCaseToggle ? (
            <AnimatePresence initial={false}>
              {caseOpen ? (
                <motion.div
                  key="case"
                  id={panelId}
                  initial={{ height: 0, opacity: 0 }}
                  animate={{
                    height: 'auto',
                    opacity: 1,
                    transition: {
                      height: { duration: reduceMotion ? 0 : 0.45, ease: EASE },
                      opacity: { duration: reduceMotion ? 0 : 0.35, delay: 0.1 },
                    },
                  }}
                  exit={{
                    height: 0,
                    opacity: 0,
                    transition: {
                      height: { duration: reduceMotion ? 0 : 0.35, ease: EASE },
                      opacity: { duration: 0.15 },
                    },
                  }}
                  className="overflow-hidden"
                >
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{
                      opacity: 1,
                      y: 0,
                      transition: { delay: reduceMotion ? 0 : 0.2, duration: 0.4, ease: EASE },
                    }}
                    className="mt-6 space-y-6 border-t border-zinc-200 pt-6"
                  >
                    <CaseBlock title="Overview" lines={description} />
                    <CaseBlock title="Problem" lines={textLines(project.challenges)} />
                    <CaseBlock title="What I built" lines={textLines(project.solutions)} />
                    <CaseBlock title="Result" lines={textLines(project.impact)} />
                    {extraImages.length > 0 ? (
                      <div className="grid grid-cols-2 gap-3">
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
                              sizes="(max-width: 767px) 50vw, 25vw"
                              className="object-cover"
                            />
                          </div>
                        ))}
                      </div>
                    ) : null}
                  </motion.div>
                </motion.div>
              ) : null}
            </AnimatePresence>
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
    <section id="projects" className="relative overflow-clip bg-white py-24 md:py-32">
      <SectionBackdrop variant="blueprint" />
      <div className="container relative z-10 mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.5, ease: EASE }}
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

            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:gap-8">
              {displayProjects.map((project, index) => (
                <ProjectCard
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
