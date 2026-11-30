import axios from "axios";

const LOCAL_API_URL = "http://localhost:8000";
const RENDER_API_URL = "https://ai-bi.onrender.com";

export const AUTH_TIMEOUT_MS = 45_000;
export const API_TIMEOUT_MS = 120_000;

/**
 * Resolve the FastAPI base URL at call time (never cache across SSR → client).
 */
export function getApiBaseUrl(): string {
  const fromEnv = process.env.NEXT_PUBLIC_API_URL?.trim();
  if (fromEnv) {
    return fromEnv.replace(/\/$/, "");
  }

  if (typeof window !== "undefined") {
    const host = window.location.hostname.toLowerCase();
    if (host.endsWith(".onrender.com")) {
      return RENDER_API_URL;
    }
  }

  return LOCAL_API_URL;
}

/** Wake a sleeping free-tier API before the user submits a form. */
export function wakeApiServer(): void {
  if (typeof window === "undefined") return;
  const url = `${getApiBaseUrl()}/health`;
  void fetch(url, { method: "GET", mode: "cors", cache: "no-store" }).catch(() => {
    // Ignore wake failures; the real request will surface errors.
  });
}

export const apiClient = axios.create({
  timeout: API_TIMEOUT_MS,
});

apiClient.interceptors.request.use((config) => {
  config.baseURL = getApiBaseUrl();
  return config;
});
