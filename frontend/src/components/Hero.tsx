'use client';

import { Fragment, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import { apiService } from '@/services/api';
import Magnetic from './Magnetic';
import CountUp from './CountUp';
import { EASE_OUT } from '@/lib/motion';
import SectionBackdrop from '@/components/SectionBackdrop';

const copy = {
  name: 'Giga Hidjrika Aura Adkhy',
  headline: 'Building dependable software for real users.',
  subhead: 'I design and ship full-stack products, backend services, and AI features with an emphasis on reliability, maintainability, and clear product outcomes.',
  ctaPrimary: 'Explore projects',
  ctaSecondary: 'Get in touch',
};

interface HeroProps {
  /** Server-rendered profile (ISR). When present, skips the client fetch. */
  initialProfile?: { location?: string | null } | null;
}

/** One word rising out of an overflow clip — the site's reveal DNA. */
const MaskedWord = ({
  word,
  delay,
  className = '',
}: {
  word: string;
  delay: number;
  className?: string;
}) => (
  <span className="inline-block overflow-hidden align-bottom pb-[0.08em] -mb-[0.08em]">
    <motion.span
      className={`inline-block ${className}`}
      initial={{ y: '112%' }}
      animate={{ y: 0 }}
      transition={{ duration: 0.85, ease: EASE_OUT, delay }}
    >
      {word}
    </motion.span>
  </span>
);

const Hero = ({ initialProfile = null }: HeroProps) => {
  const [profile, setProfile] = useState<{ location?: string | null } | null>(initialProfile);
  const reduceMotion = useReducedMotion();
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (initialProfile) return; // server data present — no client fetch needed
    let cancelled = false;
    const loadProfile = async () => {
      try {
        const data = await apiService.getProfile();
        if (!cancelled) setProfile(data);
      } catch (error) {
        if (!cancelled) console.error('Failed to load profile data:', error);
      }
    };
    loadProfile();
    return () => {
      cancelled = true;
    };
  }, [initialProfile]);

  const location = profile?.location || 'Yogyakarta, Indonesia';

  // Scroll-linked exit: the type block drifts up and fades as you scroll past.
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start start', 'end start'],
  });
  const textY = useTransform(scrollYProgress, [0, 1], [0, -70]);
  const textOpacity = useTransform(scrollYProgress, [0, 0.75], [1, 0]);

  const nameLines = [
    { words: ['Giga', 'Hidjrika'] },
    { words: ['Aura', 'Adkhy'] },
  ];
  let wordDelay = 0.25;

  const fadeUp = (delay: number) => ({
    initial: { opacity: 0, y: 18 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.7, ease: EASE_OUT, delay },
  });

  return (
    <section
      id="hero"
      ref={sectionRef}
      className="relative min-h-[88vh] bg-zinc-50 flex items-center overflow-clip pt-28 pb-16 md:pt-32 md:pb-20"
    >
      <SectionBackdrop variant="orbits" />
      <div className="container relative z-10 mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-[minmax(0,1fr)_400px] lg:items-center lg:gap-8">

          {/* Type block: availability sentence, the name, headline, CTAs, stats */}
          <motion.div
            style={reduceMotion ? undefined : { y: textY, opacity: textOpacity }}
            className="max-w-2xl"
          >
            <motion.p {...fadeUp(0.1)} className="text-sm text-zinc-500">
              <span className="font-medium text-emerald-600">Available for work</span> in {location}
            </motion.p>

            {/* Name: per-word masked rise, two lines, single colour */}
            <h1
              aria-label={copy.name}
              className="mt-5 break-words text-[2.9rem] sm:text-6xl md:text-7xl lg:text-[4.75rem] font-medium tracking-tight text-zinc-900 leading-[1.04]"
            >
              {nameLines.map((line, lineIdx) => (
                <Fragment key={lineIdx}>
                  <span className="block">
                    {line.words.map((word) => {
                      const delay = wordDelay;
                      wordDelay += 0.09;
                      return (
                        <Fragment key={word}>
                          {line.words.indexOf(word) > 0 && ' '}
                          <MaskedWord word={word} delay={delay} className="text-zinc-900" />
                        </Fragment>
                      );
                    })}
                  </span>
                </Fragment>
              ))}
            </h1>

            <motion.div {...fadeUp(0.6)} className="mt-7 max-w-xl">
              <h2 className="text-xl md:text-2xl font-medium tracking-tight text-zinc-800 leading-snug">
                {copy.headline}
              </h2>
              <p className="mt-4 text-[15px] md:text-base leading-relaxed text-zinc-600">
                {copy.subhead}
              </p>
            </motion.div>

            <motion.div
              {...fadeUp(0.75)}
              className="mt-9 flex flex-wrap items-center gap-4"
            >
              <Magnetic strength={0.3}>
                <Link
                  href="#projects"
                  className="inline-flex items-center justify-center px-6 py-3 text-sm font-medium text-white transition-colors bg-zinc-900 rounded-lg hover:bg-zinc-800 duration-300"
                >
                  {copy.ctaPrimary}
                </Link>
              </Magnetic>
              <Magnetic strength={0.3}>
                <Link
                  href="#contact"
                  className="inline-flex items-center justify-center px-6 py-3 text-sm font-medium transition-colors bg-white border border-zinc-200 rounded-lg text-zinc-900 hover:border-zinc-300 duration-300"
                >
                  {copy.ctaSecondary}
                </Link>
              </Magnetic>
            </motion.div>

            {/* The two real numbers, counted up as they land */}
            <motion.div
              {...fadeUp(0.9)}
              className="mt-12 grid grid-cols-2 gap-x-6 gap-y-8 pt-8 border-t border-zinc-200 sm:max-w-sm"
            >
              <div>
                <p className="text-2xl font-medium tracking-tight text-zinc-900">
                  <CountUp value={12} suffix="+" />
                </p>
                <p className="mt-1.5 text-sm text-zinc-500">Projects shipped</p>
              </div>
              <div>
                <p className="text-2xl font-medium tracking-tight text-zinc-900">
                  <CountUp value={3} suffix="+" />
                </p>
                <p className="mt-1.5 text-sm text-zinc-500">Years building</p>
              </div>
            </motion.div>
          </motion.div>

          {/* Single portrait: large 4:5 beside the name on desktop,
              a 3:2 crop below the text on mobile */}
          <motion.div
            initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: EASE_OUT, delay: 0.35 }}
            className="relative mx-auto w-full max-w-md lg:mx-0 lg:max-w-none"
          >
            <div className="relative mx-auto aspect-[4/5] w-full max-w-[300px] overflow-hidden rounded-2xl bg-zinc-100 sm:max-w-xs lg:mx-0 lg:-ml-6 lg:mt-2 lg:max-w-none">
              <Image
                src="/giga-pics/giga-1.webp"
                alt="Portrait of Giga Hidjrika Aura Adkhy, software engineer"
                fill
                priority
                className="object-cover"
                sizes="(max-width: 1024px) 90vw, 400px"
              />
            </div>
          </motion.div>

        </div>
      </div>
    </section>
  );
};

export default Hero;
