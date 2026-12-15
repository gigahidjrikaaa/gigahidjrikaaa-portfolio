// src/app/more/page.tsx
import { permanentRedirect } from "next/navigation";

/**
 * The secondary page was renamed from "/more" to "/credentials".
 * Old links get a permanent 308 redirect; no UI is rendered here.
 */
export default function MorePage() {
  permanentRedirect("/credentials");
  return null; // never reached: permanentRedirect throws the redirect
}
