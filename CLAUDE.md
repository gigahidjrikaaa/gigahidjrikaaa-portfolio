# Project Context

## Design Context

### Users

Primary audience is mixed: hiring managers/recruiters, potential clients, and technical peers. Most visitors are evaluating quickly on mobile and desktop to decide whether to contact, hire, or collaborate. The site should support multiple outcomes at once: drive contact inquiries, attract interview/job opportunities, generate client leads, and reinforce technical credibility.

### Brand Personality

Brand personality: smart, all-rounder, fast-learner.
Voice should balance technical depth with approachability. The interface should evoke confidence and trust first, while still feeling premium and creative rather than rigid.

### Aesthetic Direction

Light-first experience.
Core palette must be black and white (shades are flexible), with careful contrast and restrained supporting tones when needed for hierarchy. Visual direction should feel modern, intentional, and high-signal, not boring or plain.

Use authentic visuals (real project/product imagery and personal assets) over generic placeholders. Motion should be purposeful and support comprehension, with reduced-motion-safe behavior by default.

### Design Principles

1. Prioritize conversion clarity: every major section should make next steps obvious (especially contact and proof of capability).
2. Keep the visual system light-first and black/white-led, using contrast, spacing, and typography to create hierarchy before adding color.
3. Show technical credibility through concrete evidence (projects, outcomes, architecture decisions) while keeping language human and approachable.
4. Avoid generic/template-like UI patterns; prefer distinctive composition with consistent spacing, rhythm, and image quality.
5. Treat accessibility as a hard requirement: WCAG AA baseline, keyboard-first interaction, reduced-motion support, and color-blind-safe contrast checks.

## Brand & Visual Identity (verified against code, Oct 2026)

### Logo — "The GHA Ball" (rebuilt Dec 2026)
- Concept (`src/components/Logo.tsx`): a ball drawn the Dribbble way, with a ring and curved seams, that hides three initials. The **ring** is open on the right (**G**). A **peak with two legs** stands inside it (**A**); those legs are the uprights of an **H**, and its bar, in emerald, is also the G's bar. One shape, one accent, nothing else.
- The ring and peak are `currentColor`; the crossbar is `var(--accent-color, #10b981)`. Stroke width 8 on a 100 unit box, butt caps, round join at the peak. No hover animation.
- Favicon: `src/app/icon.svg` and `public/logo.svg`, white ring and peak + emerald crossbar on a black rounded tile (`#0A0A0A`, 22 radius).
- **The `Logo` component is the only brand mark**: Navbar (h-7), Footer (h-8 + "Giga Hidjrika" wordmark) and the admin shell header (h-9). Never substitute text tiles ("GH") or bracket wordmarks ("[GigaDev]") for it.

### Typography
- **Headings: Sora** (variable). **Body: Instrument Sans** (variable). Both self-hosted via `next/font/google` in `src/app/layout.tsx`, declared directly as `--font-heading` / `--font-body` on `<html>` (merged resolution Oct 2026: the redesign switched from the original Poppins/Roboto — do not reintroduce those, and never add a Google Fonts `<link>` or CSS `@import`).
- **Section headers (Dec 2026 de-slop):** headline only, left aligned, one colour (`text-zinc-900`, about `text-3xl md:text-5xl font-semibold tracking-tight`), with an optional single sentence directly below (`max-w-[60ch] text-zinc-600`). **No** small uppercase wide-tracked eyebrow labels, **no** split header (headline left, paragraph floating right), **no** two-tone headline, **no** section numbers.
- **Visible text:** no em/en dashes (comma, period or hyphen), no `·` separator chains, sentence case for buttons, nav, dates and labels. One label per intent: every contact CTA is "Get in touch".
- **Radius scale:** containers and images `rounded-2xl`, buttons and inputs `rounded-lg`, filter/tag chips `rounded-full`.
- **Decorations removed (do not reintroduce):** rotating text badge, corner orbit circles, background grid, polaroid stacks with fake captions, scroll cues, percent skill bars, pills overlaid on images, decorative status dots.

### Color System
- **Core: black & white only** (Tailwind `zinc` scale), light-first. **Light-only since the Oct 2026 redesign** — the dark-mode ThemeToggle was removed; `.dark` tokens remain in globals.css but nothing activates them.
- **Emerald `#10B981`** — the single functional accent: "available for work" pulse, success/live states, admin badges. Use for status, never for decoration.
- **Sky `#0EA5E9`–`#38BDF8`** — reserved for the globe and its sky-blue marker dots on `/credentials` (that section is light zinc like the rest since the Dec 2026 credentials rename); signals technology/global reach.
- Neutrals and one dark section provide contrast; hierarchy comes from typography, spacing, and grayscale — not added hues.

### Visual Motifs
- **Photos** (Dec 2026): one large portrait in the hero (`rounded-2xl`, visible on mobile) and one in About; no polaroid frames or caption stickers.
- **Status indicators are calm**: real state is said in plain emerald text ("Available for work", "Current", "Active"). No dots by default, and no pulsing/`animate-ping` glows.
- **No neon**: no cyan/pink gradients, glass cards with neon rings, animated corner brackets, or glow shadows.
- **Decorative geometry removed (Dec 2026):** `CodeBrackets`, `GridPattern`, `FloatingShapes`, `BackgroundBlob`, `OrbitalRings` and the `decorations/sections/*Graphic` files were deleted. The only sanctioned section background is `SectionBackdrop` (`src/components/SectionBackdrop.tsx`): one gray line pattern per section plus one thin emerald accent line, drawn in code, never images or video.
- New sections pick one of the existing `SectionBackdrop` variants (`orbits`, `blueprint`, `streams`, `waves`, `ledger`, `nodes`, `ticks`, `dots`, `stripes`, `converge`) rather than inventing a new decoration.
- **Orbital/global imagery**: the Three.js globe on `/credentials` (the former `/more` page) ties back to the earlier orbit concept (globe dots/arcs are the one sanctioned animated-dot context).

### Motion
- Framer Motion throughout; entrance reveals (0.6–1.1s, expo-out easing) and spring-based hover micro-interactions.
- Hard rule: everything respects `prefers-reduced-motion` (global CSS kill-switch + `useReducedMotion()` in components, e.g. globe spin pauses).
- Performance rule: the Three.js globe only mounts when its section enters the viewport; heavy visuals must stay behind `next/dynamic` + visibility gates.
