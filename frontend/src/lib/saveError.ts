import { ApiError } from "@/services/api";

/**
 * One plain-language reason for a failed save, shared by every admin form.
 * By the time a request reaches the server the form's own validation has run,
 * so the answer here is the server's, and it should say what actually happened.
 */
export function saveErrorDescription(error: unknown, fallback = "Nothing you typed was lost. Try again."): string {
  if (error instanceof ApiError) {
    if (error.status === 401) {
      return "Your sign-in expired, so the server refused the save. Sign in again; this form keeps what you typed.";
    }
    if (error.status === 403) {
      return /csrf/i.test(error.message)
        ? "The server could not verify this request. Try again, and reload the page if it keeps happening. Nothing you typed was lost."
        : "The server refused the save: this account is signed in but not allowed to do that.";
    }
    if (error.status === 422) {
      return error.message.startsWith("API Error")
        ? "The server rejected a value in this form. Check the link and image fields, then try again."
        : error.message;
    }
    if (error.status >= 500) {
      return "The server had a problem saving. Nothing was lost. Try again in a moment.";
    }
    if (!error.message.startsWith("API Error")) return error.message;
  } else if (error instanceof Error && error.message && !error.message.startsWith("API Error")) {
    return error.message;
  }
  return fallback;
}
