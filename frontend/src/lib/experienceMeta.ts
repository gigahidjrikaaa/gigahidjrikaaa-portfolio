/**
 * Shared by the public experience timeline and its detail modal.
 */

/** "Full-time" and "Remote" said in one quiet phrase, or nothing when unset. */
export function roleMeta(item: {
  employment_type?: string | null;
  workplace_type?: string | null;
}): string {
  return [item.employment_type, item.workplace_type].filter(Boolean).join(", ");
}

/** Skills are stored as one comma separated string. */
export function skillList(value?: string | null): string[] {
  return (value || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}
