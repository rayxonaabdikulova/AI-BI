"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import axios from "axios";
import { AUTH_TIMEOUT_MS, getApiBaseUrl, wakeApiServer } from "@/lib/api";

type AuthContextValue = {
  token: string | null;
  initialized: boolean;
  login: (username: string, password: string) => Promise<void>;
  register: (username: string, password: string) => Promise<void>;
  logout: () => void;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const TOKEN_STORAGE_KEY = "ai-bi-token";

type TokenResponse = {
  access_token: string;
  token_type: string;
};

type Credentials = {
  username: string;
  password: string;
};

async function postAuth<T>(path: string, body: Credentials): Promise<T> {
  const apiBase = getApiBaseUrl();
  const url = `${apiBase}${path}`;
  try {
    const { data } = await axios.post<T>(url, body, { timeout: AUTH_TIMEOUT_MS });
    return data;
  } catch (err) {
    // One retry helps when Render free tier is waking up.
    if (axios.isAxiosError(err) && !err.response) {
      wakeApiServer();
      await new Promise((resolve) => setTimeout(resolve, 1500));
      const { data } = await axios.post<T>(url, body, { timeout: AUTH_TIMEOUT_MS });
      return data;
    }
    throw err;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  });
  const [initialized] = useState(true);

  useEffect(() => {
    // Keep free-tier API warm while the user is signed in.
    if (!token) return;
    wakeApiServer();
    const id = window.setInterval(() => wakeApiServer(), 8 * 60 * 1000);
    return () => window.clearInterval(id);
  }, [token]);

  const persistToken = useCallback((newToken: string) => {
    setToken(newToken);
    localStorage.setItem(TOKEN_STORAGE_KEY, newToken);
  }, []);

  const login = useCallback(
    async (username: string, password: string) => {
      const data = await postAuth<TokenResponse>("/api/login", { username, password });
      if (!data?.access_token) {
        throw new Error("Login failed: token missing in response.");
      }
      persistToken(data.access_token);
    },
    [persistToken],
  );

  const register = useCallback(
    async (username: string, password: string) => {
      const data = await postAuth<TokenResponse>("/api/register", { username, password });
      if (data?.access_token) {
        persistToken(data.access_token);
        return;
      }
      await login(username, password);
    },
    [login, persistToken],
  );

  const logout = useCallback(() => {
    setToken(null);
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    sessionStorage.removeItem(TOKEN_STORAGE_KEY);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ token, initialized, login, register, logout }),
    [initialized, login, logout, register, token],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider.");
  }
  return context;
}
