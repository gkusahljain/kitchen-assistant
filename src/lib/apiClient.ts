import { Capacitor } from "@capacitor/core";

/**
 * Resolves API paths for both web (relative /api/*) and native Capacitor builds
 * (pointing to NEXT_PUBLIC_API_BASE_URL when running in an exported static bundle).
 */
export function resolveApiUrl(path: string): string {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;

  if (typeof window !== "undefined" && Capacitor.isNativePlatform()) {
    const base = (process.env.NEXT_PUBLIC_API_BASE_URL || "").replace(/\/+$/, "");
    if (!base) {
      throw new Error(
        "NEXT_PUBLIC_API_BASE_URL is not configured for this native mobile build. Deploy the API backend to Vercel and rebuild."
      );
    }
    return `${base}${normalizedPath}`;
  }

  return normalizedPath;
}

export async function apiFetch(path: string, init?: RequestInit): Promise<Response> {
  const url = resolveApiUrl(path);
  return fetch(url, init);
}
