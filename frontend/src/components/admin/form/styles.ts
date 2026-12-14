/** The one set of control styles for every admin form. */

export const controlClass =
  "w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 shadow-xs outline-none transition placeholder:text-slate-400 focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400";

export const inputClass = `${controlClass} h-10`;

export const textareaClass = `${controlClass} min-h-24 resize-y py-2 leading-relaxed`;

export const selectClass = `${controlClass} h-10 pr-8`;

/** Add this when the field has an error. */
export const invalidClass = "border-rose-400 focus:border-rose-600 focus:ring-rose-600/10";

export const fieldLabelClass = "text-sm font-medium text-slate-700";
