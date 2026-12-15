"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

/**
 * Moving line work for the background of a section. Every pattern is one
 * shade of gray, drawn in code, and shares a handful of CSS keyframes (see
 * `.sb-anim` in globals.css). Each line carries its own timing as CSS
 * variables. The parent section needs `relative overflow-hidden`, and its
 * content needs to sit above this (`relative z-10`).
 */
export type BackdropVariant =
  | 'orbits'
  | 'blueprint'
  | 'streams'
  | 'waves'
  | 'ledger'
  | 'nodes'
  | 'ticks'
  | 'dots'
  | 'stripes'
  | 'converge';

interface SectionBackdropProps {
  variant: BackdropVariant;
  className?: string;
}

interface Move {
  /** Seconds for one loop. */
  t: number;
  /** Start offset in seconds; negative values scatter the loops. */
  dl?: number;
  /** Translate at the start of the loop, as a percentage of the viewBox. */
  fx?: string;
  fy?: string;
  /** Translate at the end of the loop. Defaults to a standstill. */
  tx?: string;
  ty?: string;
  /** Rotation or scale origin, as a percentage of the viewBox. */
  o?: string;
  dir?: 'reverse';
}

// Offscreen-to-offscreen travel for elements that are not periodic: anything
// drawn at x >= 1500 starts far left of the frame and ends where it was drawn.
const TRAVEL_FROM = '-160%';

function a(move: Move, name = 'sb-move'): CSSProperties {
  // Every loop runs at the pace written in each pattern (slow on purpose).
  const vars: Record<string, string> = { '--n': name, '--t': `${move.t}s` };
  if (move.dl !== undefined) vars['--dl'] = `${move.dl}s`;
  if (move.fx !== undefined) vars['--fx'] = move.fx;
  if (move.fy !== undefined) vars['--fy'] = move.fy;
  if (move.tx !== undefined) vars['--tx'] = move.tx;
  if (move.ty !== undefined) vars['--ty'] = move.ty;
  if (move.o !== undefined) vars['--o'] = move.o;
  if (move.dir) vars['--dir'] = move.dir;
  return vars as CSSProperties;
}

const INK = { fill: 'none', stroke: 'currentColor', strokeWidth: 1 } as const;
const ACCENT = 'text-emerald-300';

function Orbits() {
  const cx = 1080;
  const cy = 430;
  const origin = `${((cx / 1440) * 100).toFixed(2)}% ${((cy / 900) * 100).toFixed(2)}%`;
  const rings = [130, 205, 290, 385, 490];
  return (
    <>
      {rings.map((r, i) => {
        const circumference = 2 * Math.PI * r;
        return (
          <g key={r} className="sb-anim" style={a({ t: 70 + i * 28, dir: i % 2 ? 'reverse' : undefined, o: origin }, 'sb-rot')}>
            <circle cx={cx} cy={cy} r={r} {...INK} strokeDasharray={`${circumference * 0.34} ${circumference * 0.22}`} />
          </g>
        );
      })}
      {[205, 385].map((r, i) => (
        <g key={r} className="sb-anim" style={a({ t: 24 + i * 14, dir: i ? 'reverse' : undefined, o: origin }, 'sb-rot')}>
          <circle cx={cx + r} cy={cy} r={4} fill="currentColor" />
          {i === 1 ? <circle cx={cx - r} cy={cy} r={3} className={ACCENT} fill="currentColor" /> : null}
        </g>
      ))}
    </>
  );
}

function Blueprint() {
  const count = 20;
  return (
    <>
      <g className="sb-anim" style={a({ t: 46, fx: '-10%' })}>
        {Array.from({ length: count }, (_, i) => {
          const x = i * 144 - 300;
          return <line key={i} x1={x} y1={-80} x2={x + 430} y2={980} {...INK} />;
        })}
      </g>
      <g className="sb-anim" style={a({ t: 64, fx: '-10%', dir: 'reverse' })}>
        {Array.from({ length: count }, (_, i) => {
          const x = i * 144 - 300;
          return <line key={i} x1={x} y1={-80} x2={x - 430} y2={980} {...INK} />;
        })}
      </g>
      <g className="sb-anim" style={a({ t: 58, fx: TRAVEL_FROM })}>
        <rect x={1500} y={150} width={420} height={260} rx={28} {...INK} />
        <rect x={2140} y={430} width={560} height={320} rx={28} {...INK} />
        <rect x={2900} y={120} width={260} height={160} rx={20} {...INK} className={ACCENT} />
      </g>
    </>
  );
}

function Streams() {
  const rows = [50, 120, 200, 290, 390, 500, 610, 720, 820, 880];
  return (
    <>
      {rows.map((y, i) => (
        <g key={y} className="sb-anim" style={a({ t: 20 + i * 4.5, dl: -(i * 9.3), fx: TRAVEL_FROM })}>
          <line x1={1500} y1={y} x2={1500 + 140 + (i % 4) * 90} y2={y} {...INK} className={i === 4 ? ACCENT : undefined} />
        </g>
      ))}
    </>
  );
}

function wavePath(y: number, amplitude: number, phase: number): string {
  const period = 144;
  const width = 1728;
  let d = `M0 ${y}`;
  for (let x = 12; x <= width; x += 12) {
    const dy = Math.sin((x / period) * 2 * Math.PI + phase) * amplitude;
    d += ` L${x} ${(y + dy).toFixed(1)}`;
  }
  return d;
}

function Waves() {
  const waves = [
    { y: 150, amplitude: 26, phase: 0 },
    { y: 300, amplitude: 38, phase: 1.2 },
    { y: 450, amplitude: 30, phase: 2.6 },
    { y: 600, amplitude: 42, phase: 0.7 },
    { y: 750, amplitude: 24, phase: 3.4 },
  ];
  return (
    <>
      {waves.map((wave, i) => (
        <path
          key={wave.y}
          d={wavePath(wave.y, wave.amplitude, wave.phase)}
          {...INK}
          className={cn('sb-anim', i === 2 ? ACCENT : undefined)}
          style={a({ t: 26 + i * 9, dl: -(i * 7), fx: '-10%', dir: i % 2 ? 'reverse' : undefined })}
        />
      ))}
    </>
  );
}

function Ledger() {
  return (
    <>
      {Array.from({ length: 14 }, (_, i) => (
        <line key={i} x1={-50} y1={i * 72} x2={1500} y2={i * 72} {...INK} />
      ))}
      <g className="sb-anim" style={a({ t: 16, fx: TRAVEL_FROM })}>
        <line x1={1500} y1={-50} x2={1500} y2={950} {...INK} />
      </g>
      <g className="sb-anim" style={a({ t: 23, dl: -11, fx: TRAVEL_FROM })}>
        <line x1={1500} y1={-50} x2={1500} y2={950} {...INK} className={ACCENT} />
      </g>
      {[216, 504, 720].map((y, i) => (
        <g key={y} className="sb-anim" style={a({ t: 12 + i * 4, dir: i % 2 ? 'reverse' : undefined }, 'sb-dash')}>
          <line x1={-100} y1={y} x2={1540} y2={y} {...INK} strokeDasharray="90 390" />
        </g>
      ))}
    </>
  );
}

function Nodes() {
  const columns = [115, 317, 518, 922, 1123, 1325];
  return (
    <>
      {columns.map((x) => (
        <line key={x} x1={x} y1={-50} x2={x} y2={950} {...INK} />
      ))}
      {[300, 600].map((y) => (
        <g key={y} className="sb-anim" style={a({ t: 14 }, 'sb-dash')}>
          <line x1={-100} y1={y} x2={1540} y2={y} {...INK} strokeDasharray="60 420" />
        </g>
      ))}
      {columns.map((x, i) =>
        [0, 1].map((n) => (
          <g
            key={`${x}-${n}`}
            className="sb-anim"
            style={a({ t: 26 + i * 5 + n * 9, dl: -(i * 11 + n * 5), ty: '115%' })}
          >
            <circle cx={x} cy={-20} r={n ? 3 : 4} fill="currentColor" className={i === 3 && !n ? ACCENT : undefined} />
          </g>
        ))
      )}
    </>
  );
}

function tickHeight(i: number): number {
  return 30 + 140 * Math.abs(Math.sin(i * 0.42) * Math.cos(i * 0.13));
}

function Ticks() {
  const count = 41;
  return (
    <>
      <g className="sb-anim" style={a({ t: 16, fx: '-2.5%' })}>
        {Array.from({ length: count }, (_, i) => {
          const half = tickHeight(i) / 2;
          return <line key={i} x1={i * 36} y1={450 - half} x2={i * 36} y2={450 + half} {...INK} />;
        })}
      </g>
      <g className="sb-anim opacity-40" style={a({ t: 22, fx: '-2.5%', dir: 'reverse' })}>
        {Array.from({ length: count }, (_, i) => {
          const half = tickHeight(i + 9) / 2;
          return <line key={i} x1={i * 36} y1={450 - half} x2={i * 36} y2={450 + half} {...INK} />;
        })}
      </g>
      <g className="sb-anim" style={a({ t: 11, dl: -4, fx: TRAVEL_FROM })}>
        <line x1={1500} y1={250} x2={1500} y2={650} {...INK} className={ACCENT} />
      </g>
    </>
  );
}

function Dots() {
  return (
    <>
      <g className="sb-anim" style={a({ t: 30, fx: '-5%', fy: '-8%' })}>
        {Array.from({ length: 23 }, (_, i) =>
          Array.from({ length: 15 }, (_, j) => (
            <circle key={`${i}-${j}`} cx={i * 72} cy={j * 72} r={2} fill="currentColor" />
          ))
        )}
      </g>
      <g className={ACCENT}>
        <circle cx={648} cy={288} r={5} fill="none" stroke="currentColor" strokeWidth={1} />
        <circle cx={1152} cy={648} r={5} fill="none" stroke="currentColor" strokeWidth={1} />
      </g>
    </>
  );
}

function Stripes() {
  const count = 28;
  return (
    <>
      <g className="sb-anim" style={a({ t: 40, fx: '-10%' })}>
        {Array.from({ length: count }, (_, i) => (
          <line
            key={i}
            x1={i * 144 - 900}
            y1={-50}
            x2={i * 144 + 100}
            y2={950}
            {...INK}
            className={i === 23 ? ACCENT : undefined}
          />
        ))}
      </g>
      <g className="sb-anim opacity-40" style={a({ t: 70, fx: '-10%', dir: 'reverse' })}>
        {Array.from({ length: 16 }, (_, i) => (
          <line key={i} x1={i * 144 - 900} y1={950} x2={i * 144 + 100} y2={-50} {...INK} />
        ))}
      </g>
    </>
  );
}

function Converge() {
  const cx = 720;
  const cy = 450;
  const spoke = (angle: number, length: number) => ({
    x2: cx + Math.cos((angle * Math.PI) / 180) * length,
    y2: cy + Math.sin((angle * Math.PI) / 180) * length,
  });
  return (
    <>
      <g className="sb-anim" style={a({ t: 110 }, 'sb-rot')}>
        {Array.from({ length: 18 }, (_, i) => {
          const end = spoke(i * 20, 900);
          return <line key={i} x1={cx} y1={cy} x2={end.x2} y2={end.y2} {...INK} />;
        })}
      </g>
      <g className="sb-anim opacity-50" style={a({ t: 60, dir: 'reverse' }, 'sb-rot')}>
        {Array.from({ length: 6 }, (_, i) => {
          const end = spoke(15 + i * 60, 430);
          return <line key={i} x1={cx} y1={cy} x2={end.x2} y2={end.y2} {...INK} />;
        })}
        <circle cx={cx} cy={cy} r={250} {...INK} strokeDasharray="160 130" />
      </g>
      <g className={ACCENT}>
        <circle cx={cx} cy={cy} r={180} fill="none" stroke="currentColor" strokeWidth={1} strokeDasharray="200 931" className="sb-anim" style={a({ t: 18 }, 'sb-rot')} />
      </g>
    </>
  );
}

const PATTERNS: Record<BackdropVariant, () => ReactNode> = {
  orbits: Orbits,
  blueprint: Blueprint,
  streams: Streams,
  waves: Waves,
  ledger: Ledger,
  nodes: Nodes,
  ticks: Ticks,
  dots: Dots,
  stripes: Stripes,
  converge: Converge,
};

export default function SectionBackdrop({ variant, className }: SectionBackdropProps) {
  const ref = useRef<HTMLDivElement>(null);
  const Pattern = PATTERNS[variant];

  // Lines only animate while the section is on screen.
  useEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        node.style.setProperty('--play', entry.isIntersecting ? 'running' : 'paused');
      },
      { rootMargin: '10% 0px' }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      aria-hidden
      className={cn(
        'sb pointer-events-none absolute inset-0 z-0 text-zinc-300',
        // Rays read busier than flat patterns, so they are drawn lighter.
        variant === 'converge' && 'opacity-60',
        className
      )}
    >
      <svg className="h-full w-full" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" focusable="false">
        <Pattern />
      </svg>
    </div>
  );
}
