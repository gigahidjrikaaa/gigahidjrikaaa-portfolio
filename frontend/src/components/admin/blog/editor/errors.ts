/** A readable message from an unknown error, preferring the API's own detail text. */
export const errorMessage = (error: unknown, fallback: string) =>
  error instanceof Error && error.message ? error.message : fallback;
