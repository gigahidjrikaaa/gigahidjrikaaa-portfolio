// src/components/About.tsx
'use client';

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { MapPin } from 'lucide-react';
import Image from 'next/image';
import { apiService, ProfileResponse } from '@/services/api';
import { EASE_OUT } from '@/lib/motion';
import SectionBackdrop from '@/components/SectionBackdrop';

// ─── Data ─────────────────────────────────────────────────────────────────────

const milestones = [
  { year: '2021', event: 'Started CS at Universitas Gadjah Mada', current: false },
  { year: '2022', event: 'First production freelance app shipped', current: false },
  { year: '2023', event: 'Built & launched first AI product', current: false },
  { year: '2024', event: 'Deep-dived into Web3 & Solidity', current: false },
  { year: '2025', event: 'Building AI-powered developer tools', current: true },
];

const fadeUp = (delay = 0) => ({
  initial: { opacity: 0, y: 18 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 0.2 },
  transition: { duration: 0.6, ease: EASE_OUT, delay },
});

// ─── Component ────────────────────────────────────────────────────────────────

const About = () => {
  const [profile, setProfile] = useState<ProfileResponse | null>(null);
  const [avatarFailed, setAvatarFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    apiService
      .getProfile()
      .then((data) => {
        if (!cancelled) setProfile(data);
      })
      .catch(() => {
        // Static fallbacks below already cover a missing profile.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const avatarSrc =
    !avatarFailed && profile?.avatar_url ? profile.avatar_url : '/giga-pics/giga-3.webp';

  const headline = profile?.headline || 'A software engineer working across AI, blockchain, and modern web development, building products from concept to production.';
  const bio = profile?.bio || 'My work covers the full product lifecycle, from user interfaces and backend systems to AI integrations. I focus on writing clean code and shipping things that actually hold up.';
  const location = profile?.location || 'Yogyakarta, Indonesia';
  const availability = profile?.availability || 'Available for work';

  return (
    <section id="about" className="relative overflow-clip bg-zinc-50 py-24 md:py-32">
      <SectionBackdrop variant="waves" />
      <div className="container relative z-10 mx-auto px-4 sm:px-6 lg:px-8">

        {/* Header: headline + one sentence */}
        <motion.div {...fadeUp(0)} className="max-w-2xl">
          <h2 className="text-3xl md:text-5xl font-semibold tracking-tight text-zinc-900">
            A little about me
          </h2>
          <p className="mt-4 max-w-[60ch] text-zinc-600 leading-relaxed">
            {headline}
          </p>
        </motion.div>

        {/* Editorial block: portrait beside the bio */}
        <div className="mt-12 md:mt-16 grid gap-10 md:grid-cols-[minmax(0,340px)_1fr] md:gap-14 items-start">

          <motion.div {...fadeUp(0.05)} className="relative aspect-[4/5] w-full max-w-sm overflow-hidden rounded-2xl bg-zinc-100">
            <Image
              src={avatarSrc}
              alt="Portrait of Giga Hidjrika"
              fill
              className="object-cover object-center"
              sizes="(max-width: 768px) 100vw, 340px"
              onError={() => setAvatarFailed(true)}
            />
          </motion.div>

          <motion.div {...fadeUp(0.1)} className="max-w-[60ch]">
            <p className="text-base md:text-lg leading-relaxed text-zinc-600">
              {bio}
            </p>

            <div className="mt-7 space-y-2.5 text-sm">
              <p className="flex items-center gap-2 text-zinc-500">
                <MapPin className="h-4 w-4 text-zinc-400" aria-hidden />
                {location}
              </p>
              <p className="font-medium text-emerald-600">{availability}</p>
              <p className="text-zinc-500">
                Currently building: <span className="text-zinc-900">AI and full-stack tools</span>
              </p>
            </div>
          </motion.div>
        </div>

        {/* Journey: plain rows, the current year in emerald */}
        <motion.div {...fadeUp(0.1)} className="mt-14 md:mt-20">
          <h3 className="text-lg font-semibold tracking-tight text-zinc-900">My journey</h3>
          <div className="mt-6 border-t border-zinc-200">
            {milestones.map((m) => (
              <div key={m.year} className="grid grid-cols-[auto_1fr] gap-x-6 py-4 border-b border-zinc-200">
                <p className={`text-sm font-medium tabular-nums ${m.current ? 'text-emerald-600' : 'text-zinc-900'}`}>
                  {m.year}
                </p>
                <p className="text-sm text-zinc-600">{m.event}</p>
              </div>
            ))}
          </div>
        </motion.div>

      </div>
    </section>
  );
};

export default About;
