import axios from "axios";

const LOCAL_API_URL = "http://localhost:8000";
const RENDER_API_URL = "https://ai-bi.onrender.com";

/**
 * Resolve the FastAPI base URL at call time (never cache across SSR → client).
 *
 * Priority:
 * 1. NEXT_PUBLIC_API_URL (build-time env on Render/Vercel)
 * 2. Browser host on *.onrender.com → production API
 * 3. Localhost fallback for development
 */
export function getApiBaseUrl(): string {
  const fromEnv = process.env.NEXT_PUBLIC_API_URL?.trim();
  if (fromEnv) {
    return fromEnv.replace(/\/$/, "");
  }

  if (typeof window !== "undefined") {
    const host = window.location.hostname.toLowerCase();
    if (host.endsWith(".onrender.com") || host === "ai-bi-frontend.onrender.com") {
      return RENDER_API_URL;
    }
  }

  return LOCAL_API_URL;
}

export const apiClient = axios.create({
  timeout: 120_000,
});

apiClient.interceptors.request.use((config) => {
  config.baseURL = getApiBaseUrl();
  return config;
});
