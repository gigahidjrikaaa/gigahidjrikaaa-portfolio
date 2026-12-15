import { NextRequest, NextResponse } from "next/server";

// Always render fresh and let this route's own cache handle repeats.
export const dynamic = "force-dynamic";
export const maxDuration = 15;

const MAX_BYTES = 400 * 1024;
const TIMEOUT_MS = 8000;
const MAX_REDIRECTS = 3;
const CACHE_TTL_MS = 10 * 60 * 1000;
const CACHE_MAX_ENTRIES = 50;

const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);
const REQUEST_HEADERS = {
  Accept: "text/html,application/xhtml+xml",
  "User-Agent": "Mozilla/5.0 (compatible; portfolio-admin-og-preview/1.0)",
};

interface OgPreviewResult {
  image: string;
  title: string;
  description: string;
  site: string;
}

interface CacheEntry {
  value: OgPreviewResult;
  expiresAt: number;
}

const cache = new Map<string, CacheEntry>();

class PreviewError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "PreviewError";
    this.status = status;
  }
}

function decodeEntities(input: string): string {
  return input.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z][a-zA-Z0-9]*);/g, (match, code: string) => {
    if (code.startsWith("#x") || code.startsWith("#X")) {
      const value = Number.parseInt(code.slice(2), 16);
      return Number.isSafeInteger(value) ? String.fromCodePoint(value) : match;
    }
    if (code.startsWith("#")) {
      const value = Number.parseInt(code.slice(1), 10);
      return Number.isSafeInteger(value) ? String.fromCodePoint(value) : match;
    }
    const named: Record<string, string> = {
      amp: "&",
      lt: "<",
      gt: ">",
      quot: '"',
      apos: "'",
      nbsp: " ",
    };
    return named[code] ?? match;
  });
}

function inCidr(value: number, base: number, bits: number): boolean {
  const mask = bits === 0 ? 0 : (0xffffffff << (32 - bits)) >>> 0;
  return (value & mask) === (base & mask);
}

function isForbiddenIpv4(value: number): boolean {
  return (
    inCidr(value, 0x00000000, 8) || // 0.0.0.0/8 (this network)
    inCidr(value, 0x0a000000, 8) || // 10.0.0.0/8 (private)
    inCidr(value, 0x64400000, 10) || // 100.64.0.0/10 (shared address space)
    inCidr(value, 0x7f000000, 8) || // 127.0.0.0/8 (loopback)
    inCidr(value, 0xa9fe0000, 16) || // 169.254.0.0/16 (link local)
    inCidr(value, 0xac100000, 12) || // 172.16.0.0/12 (private)
    inCidr(value, 0xc0a80000, 16) // 192.168.0.0/16 (private)
  );
}

/** Parse dotted IPv4 (decimal or hex parts) and plain integer forms. Returns null when host is not an IPv4 literal. */
function parseIpv4(host: string): number | null {
  if (/^\d+$/.test(host)) {
    const value = Number(host);
    return value <= 0xffffffff ? value >>> 0 : null;
  }
  const parts = host.split(".");
  if (parts.length !== 4) return null;
  let result = 0;
  for (const part of parts) {
    let value: number;
    if (/^0x[0-9a-f]+$/i.test(part)) {
      value = Number.parseInt(part, 16);
    } else if (/^\d+$/.test(part)) {
      value = Number.parseInt(part, 10);
    } else {
      return null;
    }
    if (!Number.isFinite(value) || value < 0 || value > 255) return null;
    result = (result * 256 + value) >>> 0;
  }
  return result;
}

function normalizeIpv6(host: string): string | null {
  try {
    const url = new URL(`http://[${host}]/`);
    return url.hostname.replace(/^\[(.*)\]$/, "$1").toLowerCase();
  } catch {
    return null;
  }
}

function isForbiddenIpv6(host: string): boolean {
  const normalized = normalizeIpv6(host);
  if (!normalized) return true;

  // IPv4 mapped forms such as ::ffff:192.168.1.5 (kept in hex as ::ffff:c0a8:105).
  const mapped = normalized.match(/:ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
  if (mapped) {
    const value = ((Number.parseInt(mapped[1], 16) << 16) | Number.parseInt(mapped[2], 16)) >>> 0;
    return isForbiddenIpv4(value);
  }

  if (normalized === "::" || normalized === "::1") return true;

  const firstGroup = Number.parseInt(normalized.split(":")[0] ?? "", 16);
  if (Number.isFinite(firstGroup)) {
    if (firstGroup >= 0xfc00 && firstGroup <= 0xfdff) return true; // fc00::/7 (unique local)
    if (firstGroup >= 0xfe80 && firstGroup <= 0xfebf) return true; // fe80::/10 (link local)
  }
  return false;
}

function isForbiddenHost(rawHost: string): boolean {
  const host = rawHost
    .trim()
    .toLowerCase()
    .replace(/\.$/, "")
    .replace(/^\[(.*)\]$/, "$1");
  if (!host) return true;
  if (host === "localhost" || host.endsWith(".localhost")) return true;
  if (host.endsWith(".local") || host.endsWith(".internal")) return true;

  const ipv4 = parseIpv4(host);
  if (ipv4 !== null) return isForbiddenIpv4(ipv4);
  if (host.includes(":")) return isForbiddenIpv6(host);
  return false;
}

async function readLimited(response: Response, maxBytes: number): Promise<string> {
  const reader = response.body?.getReader();
  if (!reader) return "";
  const decoder = new TextDecoder("utf-8", { fatal: false });
  let bytes = 0;
  let html = "";
  try {
    while (bytes < maxBytes) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      html += decoder.decode(value, { stream: true });
    }
  } finally {
    try {
      await reader.cancel();
    } catch {
      // Body already closed; nothing to do.
    }
  }
  return html;
}

async function fetchPageHtml(startUrl: URL): Promise<{ html: string; finalUrl: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    let current = startUrl;
    for (let hops = 0; hops <= MAX_REDIRECTS; hops += 1) {
      if (isForbiddenHost(current.hostname)) {
        throw new PreviewError(400, "This host is not allowed.");
      }

      let response: Response;
      try {
        response = await fetch(current, {
          redirect: "manual",
          signal: controller.signal,
          headers: REQUEST_HEADERS,
        });
      } catch {
        if (controller.signal.aborted) {
          throw new PreviewError(504, "The page took too long to respond.");
        }
        throw new PreviewError(502, "Could not reach that page.");
      }

      if (REDIRECT_STATUSES.has(response.status)) {
        const location = response.headers.get("location");
        if (!location) {
          throw new PreviewError(502, "The site returned a redirect without a destination.");
        }
        if (hops === MAX_REDIRECTS) {
          throw new PreviewError(502, "That page redirects too many times.");
        }
        let next: URL;
        try {
          next = new URL(location, current);
        } catch {
          throw new PreviewError(502, "The site returned an invalid redirect.");
        }
        if (!["http:", "https:"].includes(next.protocol)) {
          throw new PreviewError(400, "Redirects may only go to http or https pages.");
        }
        current = next;
        continue;
      }

      const contentType = (response.headers.get("content-type") ?? "").toLowerCase();
      if (!response.ok || !contentType.includes("html")) {
        throw new PreviewError(422, "Not a web page");
      }

      const html = await readLimited(response, MAX_BYTES);
      return { html, finalUrl: current.toString() };
    }
    throw new PreviewError(502, "That page redirects too many times.");
  } finally {
    clearTimeout(timer);
  }
}

function extractPreview(html: string, finalUrl: string): OgPreviewResult {
  const metas: { key: string; content: string }[] = [];
  const metaTagRe = /<meta\b[^>]*>/gi;
  const attrRe = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g;

  for (const tag of html.match(metaTagRe) ?? []) {
    let key = "";
    let content = "";
    for (const attr of tag.matchAll(attrRe)) {
      const name = attr[1].toLowerCase();
      const value = attr[2] ?? attr[3] ?? attr[4] ?? "";
      if (!key && (name === "property" || name === "name") && value.trim()) {
        key = value.trim().toLowerCase();
      } else if (name === "content") {
        content = value;
      }
    }
    if (key) metas.push({ key, content });
  }

  const findMetaContent = (...names: string[]): string => {
    for (const name of names) {
      const found = metas.find((meta) => meta.key === name && meta.content.trim());
      if (found) return decodeEntities(found.content).trim();
    }
    return "";
  };

  let image = "";
  const rawImage = findMetaContent("og:image", "og:image:secure_url", "twitter:image");
  if (rawImage) {
    try {
      image = new URL(rawImage, finalUrl).toString();
    } catch {
      image = "";
    }
  }

  let title = findMetaContent("og:title");
  if (!title) {
    const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    title = titleMatch ? decodeEntities(titleMatch[1]).trim() : "";
  }

  const description = findMetaContent("og:description", "description");

  let site = "";
  try {
    site = new URL(finalUrl).hostname;
  } catch {
    site = "";
  }

  return { image, title, description, site };
}

function readFromCache(key: string): OgPreviewResult | null {
  const entry = cache.get(key);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    cache.delete(key);
    return null;
  }
  return entry.value;
}

function writeToCache(key: string, value: OgPreviewResult): void {
  const now = Date.now();
  for (const [existingKey, entry] of cache) {
    if (entry.expiresAt <= now) {
      cache.delete(existingKey);
    }
  }
  while (cache.size >= CACHE_MAX_ENTRIES) {
    const oldest = cache.keys().next().value;
    if (oldest === undefined) break;
    cache.delete(oldest);
  }
  cache.set(key, { value, expiresAt: now + CACHE_TTL_MS });
}

export async function GET(request: NextRequest) {
  const rawUrl = (request.nextUrl.searchParams.get("url") ?? "").trim();
  if (!rawUrl) {
    return NextResponse.json({ error: "Provide a page URL to preview." }, { status: 400 });
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return NextResponse.json({ error: "That is not a valid URL." }, { status: 400 });
  }

  if (!["http:", "https:"].includes(parsed.protocol)) {
    return NextResponse.json({ error: "Only http and https pages can be previewed." }, { status: 400 });
  }

  if (isForbiddenHost(parsed.hostname)) {
    return NextResponse.json({ error: "This host is not allowed." }, { status: 400 });
  }

  const cacheKey = parsed.toString();
  const cached = readFromCache(cacheKey);
  if (cached) {
    return NextResponse.json(cached);
  }

  try {
    const { html, finalUrl } = await fetchPageHtml(new URL(cacheKey));
    const result = extractPreview(html, finalUrl);
    writeToCache(cacheKey, result);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof PreviewError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: "Could not read that page." }, { status: 502 });
  }
}
