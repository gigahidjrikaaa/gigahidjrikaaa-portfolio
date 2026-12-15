"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { motion } from "framer-motion";
import { ArrowUpRight, Github, Star } from "lucide-react";
import LoadingAnimation from "@/components/ui/LoadingAnimation";
import CountUp from "@/components/CountUp";
import { apiService } from "@/services/api";
import { EASE_OUT } from "@/lib/motion";
import { normalizeDashes } from "@/lib/text";
import SectionBackdrop from "@/components/SectionBackdrop";

const copy = {
  title: "Open source",
  subtitle: "Highlighted repositories and recent momentum, straight from GitHub.",
  loading: "Loading GitHub data...",
  error: "Unable to load GitHub data right now.",
  fallback: "The feed is temporarily unavailable, but the full profile is still accessible.",
  profileCta: "GitHub profile",
  highlightedRepos: "Highlighted repositories",
  topRepos: "Top repositories",
  noHighlightedRepos: "No highlighted repositories selected yet.",
  noTopRepos: "No repositories available right now.",
  stats: {
    repositories: "repositories",
    stars: "stars",
    forks: "forks",
    followers: "followers",
    activity: "recent pushes",
  },
  updated: "Updated",
  noBio: "Building practical products with clear engineering signals.",
  defaultRepoDescription: "No description provided yet.",
};

interface GitHubUser {
  login: string;
  name: string;
  bio: string;
  public_repos: number;
  followers: number;
  avatar_url: string;
  html_url: string;
}

interface GitHubRepoOwner {
  login: string;
}

interface GitHubRepo {
  id: number;
  name: string;
  full_name: string;
  description: string | null;
  language: string | null;
  stargazers_count: number;
  forks_count: number;
  html_url: string;
  topics: string[];
  updated_at: string;
  owner: GitHubRepoOwner;
}

interface GitHubEvent {
  type: string;
}

const GITHUB_USERNAME = "gigahidjrikaaa";

const formatDate = (isoDate: string): string => {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) {
    return "Unknown";
  }

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
  }).format(date);
};

const getRepoKey = (owner: string, repoName: string): string =>
  `${owner.toLowerCase()}/${repoName.toLowerCase()}`;

// ---------------------------------------------------------------------------
// Ledger row: repo name, description, language, stars, last update.
// ---------------------------------------------------------------------------
const RepoRow = ({ repo }: { repo: GitHubRepo }) => (
  <a
    href={repo.html_url}
    target="_blank"
    rel="noopener noreferrer"
    className="group block py-6"
    aria-label={`Open repository ${repo.full_name} in a new tab`}
  >
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <h4 className="text-base md:text-lg font-semibold tracking-tight text-zinc-900">
          {repo.name}
        </h4>
        <p className="mt-1 max-w-prose text-sm leading-relaxed text-zinc-600">
          {normalizeDashes(repo.description) || copy.defaultRepoDescription}
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-zinc-500">
          <span>{repo.language || "Unknown"}</span>
          <span className="inline-flex items-center gap-1">
            <Star className="h-3.5 w-3.5 text-zinc-700" fill="currentColor" aria-hidden />
            {repo.stargazers_count}
          </span>
          <span>
            {copy.updated} {formatDate(repo.updated_at)}
          </span>
        </div>
      </div>
      <ArrowUpRight
        className="mt-1 h-4 w-4 shrink-0 text-zinc-400 transition-colors group-hover:text-zinc-700"
        aria-hidden
      />
    </div>
  </a>
);

// ---------------------------------------------------------------------------
// Main section
// ---------------------------------------------------------------------------
const GitHubIntegration = () => {
  const [user, setUser] = useState<GitHubUser | null>(null);
  const [repos, setRepos] = useState<GitHubRepo[]>([]);
  const [highlightedRepos, setHighlightedRepos] = useState<GitHubRepo[]>([]);
  const [contributions, setContributions] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const fetchGitHubData = async () => {
      try {
        const [userResponse, reposResponse, highlightedResponse] = await Promise.all([
          fetch(`https://api.github.com/users/${GITHUB_USERNAME}`),
          fetch(`https://api.github.com/users/${GITHUB_USERNAME}/repos?sort=updated&per_page=30&type=owner`),
          apiService.getHighlightedGitHubRepos().catch(() => []),
        ]);

        if (!userResponse.ok || !reposResponse.ok) {
          throw new Error("GitHub API request failed");
        }

        const userData: GitHubUser = await userResponse.json();
        const repoData: GitHubRepo[] = await reposResponse.json();

        if (!cancelled) {
          setUser(userData);
          setRepos(repoData);
        }

        const activeHighlighted = highlightedResponse
          .filter((item) => item.is_active)
          .sort((a, b) => a.display_order - b.display_order);

        if (activeHighlighted.length > 0) {
          const highlightedResults = await Promise.all(
            activeHighlighted.map(async (item) => {
              const response = await fetch(
                `https://api.github.com/repos/${encodeURIComponent(item.owner)}/${encodeURIComponent(item.repo_name)}`
              );
              if (!response.ok) {
                return null;
              }
              const repo: GitHubRepo = await response.json();
              return repo;
            })
          );

          const highlightedMap = new Map<string, GitHubRepo>();
          highlightedResults.forEach((repo) => {
            if (!repo) {
              return;
            }
            highlightedMap.set(getRepoKey(repo.owner.login, repo.name), repo);
          });

          const orderedHighlighted = activeHighlighted
            .map((item) => highlightedMap.get(getRepoKey(item.owner, item.repo_name)))
            .filter((repo): repo is GitHubRepo => Boolean(repo));

          if (!cancelled) {
            setHighlightedRepos(orderedHighlighted);
          }
        } else if (!cancelled) {
          setHighlightedRepos([]);
        }

        try {
          const contributionResponse = await fetch(
            `https://api.github.com/users/${GITHUB_USERNAME}/events/public?per_page=100`
          );
          if (contributionResponse.ok) {
            const events: GitHubEvent[] = await contributionResponse.json();
            const pushEvents = events.filter((event) => event.type === "PushEvent");
            if (!cancelled) {
              setContributions(pushEvents.length);
            }
          }
        } catch {
          if (!cancelled) {
            setContributions(0);
          }
        }
      } catch (requestError) {
        console.error("Failed to fetch GitHub data:", requestError);
        if (!cancelled) {
          setError(true);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    fetchGitHubData();

    return () => {
      cancelled = true;
    };
  }, []);

  const highlightedKeys = useMemo(
    () => new Set(highlightedRepos.map((repo) => getRepoKey(repo.owner.login, repo.name))),
    [highlightedRepos]
  );

  const topRepos = useMemo(
    () => repos.filter((repo) => !highlightedKeys.has(getRepoKey(repo.owner.login, repo.name))).slice(0, 6),
    [highlightedKeys, repos]
  );

  const stats = useMemo(() => {
    const totalStars = repos.reduce((sum, repo) => sum + repo.stargazers_count, 0);
    const totalForks = repos.reduce((sum, repo) => sum + repo.forks_count, 0);

    return {
      repositories: user?.public_repos || 0,
      stars: totalStars,
      forks: totalForks,
      followers: user?.followers || 0,
    };
  }, [repos, user]);

  const profileUrl = user?.html_url ?? `https://github.com/${GITHUB_USERNAME}`;
  const profileName = user?.name || "GitHub Profile";

  if (loading) {
    return (
      <section className="relative overflow-clip bg-white py-24 md:py-32">
        <SectionBackdrop variant="blueprint" />
        <div className="container relative z-10 mx-auto px-4 sm:px-6 lg:px-8">
          <LoadingAnimation label={copy.loading} />
        </div>
      </section>
    );
  }

  if (error) {
    return (
      <section className="relative overflow-clip bg-white py-24 md:py-32">
        <SectionBackdrop variant="blueprint" />
        <div className="container relative z-10 mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <h2 className="text-3xl md:text-5xl font-semibold tracking-tight text-zinc-900">
              {copy.title}
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-zinc-600">{copy.error}</p>
            <p className="mt-2 text-sm leading-relaxed text-zinc-500">{copy.fallback}</p>
            <a
              href={profileUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-6 inline-flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-50 hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900/20"
              aria-label="Open GitHub profile in a new tab"
            >
              <Github className="h-4 w-4" aria-hidden />
              {copy.profileCta}
            </a>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section aria-labelledby="github-section-title" className="relative overflow-clip bg-white py-24 md:py-32">
      <SectionBackdrop variant="blueprint" />
      <div className="container relative z-10 mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5, ease: EASE_OUT }}
          className="mb-14 flex flex-col gap-6 md:mb-20 lg:flex-row lg:items-end lg:justify-between"
        >
          <div>
            <h2
              id="github-section-title"
              className="text-3xl md:text-5xl font-semibold tracking-tight text-zinc-900"
            >
              {copy.title}
            </h2>
            <p className="mt-4 max-w-[60ch] text-zinc-600 leading-relaxed">{copy.subtitle}</p>
          </div>

          <a
            href={profileUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 self-start rounded-lg border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-50 hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900/20 lg:self-auto"
            aria-label="Open GitHub profile in a new tab"
          >
            <Github className="h-4 w-4" aria-hidden />
            {copy.profileCta}
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
          </a>
        </motion.div>

        {/* The content below mounts after the fetch resolves, so it carries
            its own scroll reveal instead of relying on the header's. */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5, ease: EASE_OUT }}
          className="space-y-12"
        >
          {/* Profile row */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:gap-6">
            <Image
              src={user?.avatar_url || "https://github.githubassets.com/images/modules/logos_page/GitHub-Mark.png"}
              alt={`${profileName} avatar`}
              width={80}
              height={80}
              className="h-16 w-16 rounded-2xl border border-zinc-200 object-cover sm:h-20 sm:w-20"
            />

            <div className="min-w-0 flex-1">
              <h3 className="text-xl font-semibold tracking-tight text-zinc-900">
                {profileName}
              </h3>
              <p className="mt-0.5 text-sm text-zinc-500">@{user?.login || GITHUB_USERNAME}</p>
              <p className="mt-2 max-w-prose text-sm leading-relaxed text-zinc-600">
                {user?.bio || copy.noBio}
              </p>

              <div className="mt-4 flex flex-wrap items-baseline gap-x-6 gap-y-1 text-sm text-zinc-500">
                <span>
                  <CountUp value={stats.repositories} className="font-semibold text-zinc-900" /> {copy.stats.repositories}
                </span>
                <span>
                  <CountUp value={stats.stars} className="font-semibold text-zinc-900" /> {copy.stats.stars}
                </span>
                <span>
                  <CountUp value={stats.forks} className="font-semibold text-zinc-900" /> {copy.stats.forks}
                </span>
                <span>
                  <CountUp value={stats.followers} className="font-semibold text-zinc-900" /> {copy.stats.followers}
                </span>
                <span>
                  <CountUp value={contributions} className="font-semibold text-zinc-900" /> {copy.stats.activity}
                </span>
              </div>
            </div>
          </div>

          {/* Highlighted repositories ledger */}
          <div>
            <h3 className="text-lg font-semibold text-zinc-900">{copy.highlightedRepos}</h3>
            {highlightedRepos.length === 0 ? (
              <p className="mt-3 text-sm text-zinc-500">{copy.noHighlightedRepos}</p>
            ) : (
              <div className="mt-2 divide-y divide-zinc-200 border-t border-zinc-200">
                {highlightedRepos.map((repo) => (
                  <RepoRow key={getRepoKey(repo.owner.login, repo.name)} repo={repo} />
                ))}
              </div>
            )}
          </div>

          {/* Top repositories ledger */}
          <div>
            <h3 className="text-lg font-semibold text-zinc-900">{copy.topRepos}</h3>
            {topRepos.length === 0 ? (
              <p className="mt-3 text-sm text-zinc-500">{copy.noTopRepos}</p>
            ) : (
              <div className="mt-2 divide-y divide-zinc-200 border-t border-zinc-200">
                {topRepos.map((repo) => (
                  <RepoRow key={getRepoKey(repo.owner.login, repo.name)} repo={repo} />
                ))}
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </section>
  );
};

export default GitHubIntegration;
