// src/components/Skills.tsx
"use client";

import { useMemo } from 'react';
import Image from 'next/image';
import { motion } from 'framer-motion';
import { apiService, SkillResponse } from '@/services/api';
import { useApiData } from '@/hooks/useApiData';
import SectionBackdrop from '@/components/SectionBackdrop';

// Plain level words instead of percent meters. Proficiency is a 1-5 rating.
function levelLabel(proficiency: number | null | undefined): string {
  const value = typeof proficiency === 'number' && !Number.isNaN(proficiency) ? proficiency : 0;
  if (value >= 4) return 'Used in production';
  if (value >= 3) return 'Comfortable';
  return 'Exploring';
}

const Skills = () => {
  const { data: skillsData, loading, error, retry } = useApiData<SkillResponse[]>(() => apiService.getSkills());
  const skills = useMemo(() => skillsData ?? [], [skillsData]);

  const skillsByCategory = useMemo(() => {
    return skills.reduce((acc, skill) => {
      const cat = skill.category || 'Other';
      if (!acc[cat]) acc[cat] = [];
      acc[cat].push(skill);
      return acc;
    }, {} as Record<string, SkillResponse[]>);
  }, [skills]);

  const categories = Object.keys(skillsByCategory);
  // Two columns only when nothing is left half-filled: an odd block spans wide.
  const lastSpansFull = categories.length % 2 === 1;

  return (
    <section id="skills" className="relative overflow-clip bg-zinc-50 py-24 md:py-32">
      <SectionBackdrop variant="ticks" />
      <div className="container relative z-10 mx-auto px-4 sm:px-6 lg:px-8">

        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="mb-14 md:mb-20"
        >
          <h2 className="text-3xl md:text-5xl font-semibold tracking-tight text-zinc-900">
            Skills
          </h2>
          <p className="mt-4 max-w-[60ch] text-zinc-600">
            The tools I work with, grouped by category, with an honest word on how far each one goes.
          </p>
        </motion.div>

        {loading ? (
          <div aria-hidden className="grid grid-cols-1 gap-x-16 lg:grid-cols-2">
            {[0, 1].map((block) => (
              <div key={block} className="border-t border-zinc-200 py-10">
                <div className="h-5 w-32 animate-pulse rounded bg-zinc-200" />
                <div className="mt-4 divide-y divide-zinc-100">
                  {[0, 1, 2, 3].map((row) => (
                    <div key={row} className="flex items-center justify-between gap-4 py-3.5">
                      <div className="h-4 w-28 animate-pulse rounded bg-zinc-100" />
                      <div className="h-4 w-24 animate-pulse rounded bg-zinc-100" />
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div>
            <p className="text-sm text-zinc-500">Skills could not be loaded right now.</p>
            <button
              type="button"
              onClick={retry}
              className="mt-4 rounded-lg border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-50 hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900/20"
            >
              Try again
            </button>
          </div>
        ) : categories.length > 0 ? (
          // The sheet mounts after the fetch resolves, so it carries its own
          // scroll reveal instead of relying on the header's.
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="grid grid-cols-1 gap-x-16 lg:grid-cols-2">
              {categories.map((category, index) => {
                const isLast = index === categories.length - 1;
                const spansFull = lastSpansFull && isLast;
                const categorySkills = skillsByCategory[category];

                return (
                  <section
                    key={category}
                    className={`border-t border-zinc-200 py-10 ${spansFull ? 'lg:col-span-2' : ''}`}
                    aria-labelledby={`skills-category-${index}`}
                  >
                    <h3
                      id={`skills-category-${index}`}
                      className="text-lg font-semibold text-zinc-900"
                    >
                      {category}
                    </h3>

                    <ul className="mt-2 divide-y divide-zinc-100">
                      {categorySkills.map((skill) => (
                        <li
                          key={skill.id}
                          className="flex items-center justify-between gap-4 py-3.5"
                        >
                          <span className="flex min-w-0 items-center gap-2.5 font-medium text-zinc-900">
                            {skill.icon_url ? (
                              <Image
                                src={skill.icon_url}
                                alt=""
                                width={20}
                                height={20}
                                className="h-5 w-5 shrink-0 object-contain"
                              />
                            ) : null}
                            <span className="truncate">{skill.name}</span>
                          </span>
                          <span className="shrink-0 text-sm text-zinc-500">
                            {levelLabel(skill.proficiency)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </section>
                );
              })}
            </div>
          </motion.div>
        ) : (
          <p className="text-sm text-zinc-500">Skills will appear here soon.</p>
        )}
      </div>
    </section>
  );
};

export default Skills;
