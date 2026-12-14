"use client";

import { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface FormSectionProps {
  /** Also the target of the modal's jump menu. */
  id: string;
  title: string;
  description?: string;
  className?: string;
  children: ReactNode;
}

/** A titled group of fields inside a form. */
const FormSection = ({ id, title, description, className, children }: FormSectionProps) => (
  <section id={id} data-section-id={id} className={cn("scroll-mt-24 border-t border-slate-200 pt-6 first:border-t-0 first:pt-5", className)}>
    <div className="mb-4">
      <h3 className="text-base font-semibold text-slate-900">{title}</h3>
      {description ? <p className="mt-0.5 text-sm text-slate-500">{description}</p> : null}
    </div>
    {children}
  </section>
);

export default FormSection;
