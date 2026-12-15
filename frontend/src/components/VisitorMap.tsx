"use client";

import { useEffect, useState, useRef } from "react";
import { motion, useInView } from "framer-motion";
import { MapPin } from "lucide-react";
import dynamic from "next/dynamic";
import { apiService, AnalyticsStats } from "@/services/api";
import { EASE_OUT } from "@/lib/motion";

// Lazy-load Three.js globe — keeps it out of SSR and reduces initial bundle
const Globe3D = dynamic(() => import("./Globe3D"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center">
      <div className="h-48 w-48 animate-pulse rounded-full bg-zinc-200" />
    </div>
  ),
});

// ---------------------------------------------------------------------------
// Animated counter hook
// ---------------------------------------------------------------------------
const useCounter = (target: number, duration = 1200, enabled = true) => {
  const [value, setValue] = useState(0);
  const spanRef = useRef<HTMLSpanElement>(null);
  const inView = useInView(spanRef, { once: true });

  useEffect(() => {
    if (!inView || !enabled || target === 0) return;
    let start: number | null = null;
    const step = (ts: number) => {
      if (!start) start = ts;
      const progress = Math.min((ts - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.floor(eased * target));
      if (progress < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }, [inView, target, duration, enabled]);

  return { value, ref: spanRef };
};

// ---------------------------------------------------------------------------
// Quiet stat block: label above, plain number below
// ---------------------------------------------------------------------------
interface MicroStatProps {
  label: string;
  value: number | string;
  badge?: string;
  animated?: boolean;
}

function MicroStat({ label, value, badge, animated = false }: MicroStatProps) {
  const numeric = typeof value === "number" && animated;
  const { value: animatedValue, ref } = useCounter(numeric ? (value as number) : 0, 1200, animated);

  return (
    <div>
      <p className="text-xs font-medium text-zinc-500">{label}</p>
      <p className="mt-1 flex items-baseline gap-2 text-2xl font-semibold tracking-tight text-zinc-900">
        <span ref={ref}>{numeric ? animatedValue.toLocaleString() : value}</span>
        {badge ? <span className="text-xs font-medium text-emerald-600">{badge}</span> : null}
      </p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Region bars for the breakdown chart
// ---------------------------------------------------------------------------
interface RegionMicroChartProps {
  regions: AnalyticsStats['regions'];
}
function RegionMicroChart({ regions }: RegionMicroChartProps) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true });

  return (
    <div ref={ref} className="space-y-2.5">
      {regions.map(({ region, pct, color }, i) => (
        <div key={region} className="flex items-center gap-3">
          <span className="w-[130px] truncate text-left text-xs text-zinc-500">{region}</span>
          <div className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-zinc-200">
            <motion.div
              className="absolute inset-y-0 left-0 rounded-full"
              style={{ backgroundColor: color }}
              initial={{ width: 0 }}
              animate={inView ? { width: `${pct}%` } : {}}
              transition={{ duration: 1.1, delay: i * 0.08, ease: EASE_OUT }}
            />
          </div>
          <span className="w-8 text-right text-xs tabular-nums text-zinc-900">{pct}%</span>
        </div>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main section
// ---------------------------------------------------------------------------
const VisitorMap = () => {
  const [stats, setStats] = useState<AnalyticsStats | null>(null);

  const sectionRef = useRef<HTMLDivElement>(null);
  const inView = useInView(sectionRef, { once: true, amount: 0.1 });

  // On mount: record visit + start 60s heartbeat
  useEffect(() => {
    let sid = sessionStorage.getItem('v_sid');
    if (!sid) {
      sid = crypto.randomUUID();
      sessionStorage.setItem('v_sid', sid);
    }
    apiService.recordVisit(sid).catch(() => {});
    const iv = setInterval(() => apiService.recordVisit(sid!).catch(() => {}), 60_000);
    return () => clearInterval(iv);
  }, []);

  // When section enters view: fetch stats
  useEffect(() => {
    if (!inView) return;
    let cancelled = false;
    apiService
      .getAnalyticsStats()
      .then((data) => {
        if (!cancelled) setStats(data);
      })
      .catch(() => {
        // Decorative section: silently keep the empty state on failure.
      });
    return () => {
      cancelled = true;
    };
  }, [inView]);

  return (
    <section
      id="global-presence"
      ref={sectionRef}
      className="bg-white py-24 md:py-32"
    >
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section header */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5, ease: EASE_OUT }}
          className="mb-14 max-w-2xl md:mb-20"
        >
          <h2 className="text-3xl md:text-5xl font-semibold tracking-tight text-zinc-900">
            Visitors from around the world
          </h2>
          <p className="mt-4 max-w-[60ch] text-zinc-600 leading-relaxed">
            Read by engineers, founders, and hiring teams across every continent.
          </p>
        </motion.div>

        {/* Main 2-column grid: globe left, stats right */}
        <div className="grid items-center gap-12 lg:grid-cols-[1fr_380px] xl:grid-cols-[1fr_420px]">

          {/* ── Globe ────────────────────────────────────────────────────── */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, ease: EASE_OUT }}
            className="relative flex justify-center"
          >
            <div className="relative h-[420px] w-full max-w-[560px] sm:h-[560px] sm:max-w-[680px]">
              {/* Mount the Three.js globe only once the section is approached —
                  defers the WebGL context, three.js chunk, and earth texture download */}
              {inView && <Globe3D className="h-full w-full" />}
            </div>
          </motion.div>

          {/* ── Stats panel ──────────────────────────────────────────────── */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5, delay: 0.1, ease: EASE_OUT }}
            className="flex flex-col gap-8"
          >
            {/* Stats (2x2) */}
            <div className="grid grid-cols-2 gap-x-6 gap-y-6">
              <MicroStat
                label="Today"
                value={stats?.today ?? 0}
                animated={inView && stats !== null}
              />
              <MicroStat
                label="Total"
                value={stats?.total ?? 0}
                animated={inView && stats !== null}
              />
              <MicroStat
                label="Countries"
                value={stats ? `${stats.countries_count}+` : ""}
              />
              <MicroStat
                label="Online now"
                value={stats?.online_now ?? 0}
                badge="Live"
                animated={inView && stats !== null}
              />
            </div>

            {/* 7-day trend */}
            <div>
              <p className="text-xs font-medium text-zinc-500">7-day trend</p>
              {(() => {
                const sparkValues = stats?.sparkline ?? [0, 0, 0, 0, 0, 0, 0];
                const maxVal = Math.max(...sparkValues, 1);
                return (
                  <div className="mt-3 flex items-end justify-between gap-1">
                    {sparkValues.map((v, i) => {
                      const pct = (v / maxVal) * 100;
                      return (
                        <motion.div
                          key={i}
                          className={`flex-1 rounded-sm ${i === sparkValues.length - 1 ? "bg-zinc-900" : "bg-zinc-200"}`}
                          style={{
                            height: `${pct * 0.48}px`,
                            minHeight: 4,
                            maxHeight: 48,
                          }}
                          initial={{ scaleY: 0, originY: 1 }}
                          animate={inView ? { scaleY: 1 } : {}}
                          transition={{ duration: 0.6, delay: 0.2 + i * 0.06, ease: EASE_OUT }}
                        />
                      );
                    })}
                  </div>
                );
              })()}
              <div className="mt-2 flex justify-between text-xs text-zinc-400">
                {["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((d) => (
                  <span key={d}>{d}</span>
                ))}
              </div>
            </div>

            {/* Region breakdown */}
            <div>
              <p className="text-xs font-medium text-zinc-500">By region</p>
              <div className="mt-3">
                <RegionMicroChart regions={stats?.regions ?? []} />
              </div>
            </div>

            {/* Origin tags */}
            <div>
              <p className="text-xs font-medium text-zinc-500">Prominent origins</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {(stats?.top_cities.map(c => c.label) ?? []).map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex cursor-default items-center gap-1 rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-medium text-zinc-600"
                  >
                    <MapPin className="h-3 w-3 text-zinc-400" aria-hidden />
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
};

export default VisitorMap;
