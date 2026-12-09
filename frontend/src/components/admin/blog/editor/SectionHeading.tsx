"use client";

interface SectionHeadingProps {
  index: string;
  title: string;
  description: string;
}

const SectionHeading = ({ index, title, description }: SectionHeadingProps) => (
  <header className="border-b border-slate-200 pb-3">
    <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-400">{index}</p>
    <h3 className="mt-0.5 text-base font-semibold text-slate-900">{title}</h3>
    <p className="mt-0.5 text-sm text-slate-500">{description}</p>
  </header>
);

export default SectionHeading;
