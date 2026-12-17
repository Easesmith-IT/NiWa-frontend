import axios, { AxiosError } from "axios";

import {
  clearAccessToken,
  getAccessToken,
  redirectToLogin,
  registerAccessTokenRefresher,
  setAccessToken,
} from "../auth";
import { getActiveWorkspaceId } from "../workspace/workspace-state";
import { getBaseApiUrl } from "./base-url";

const getApiBaseUrl = () => getBaseApiUrl();

export const apiClient = axios.create({
  baseURL: getApiBaseUrl(),
  withCredentials: true,
});

const isPlatformEndpoint = (url?: string): boolean => {
  if (!url) return false;
  const cleanUrl = url.startsWith("/") ? url : `/${url}`;
  return cleanUrl.startsWith("/auth/") || cleanUrl === "/auth";
};

const isPublicAuthEndpoint = (url?: string): boolean => {
  if (!url) return false;
  const cleanUrl = url.startsWith("/") ? url : `/${url}`;
  return (
    cleanUrl.startsWith("/auth/login") ||
    cleanUrl.startsWith("/auth/register") ||
    cleanUrl.startsWith("/auth/refresh") ||
    cleanUrl.startsWith("/auth/logout") ||
    cleanUrl.startsWith("/auth/otp/")
  );
};

let refreshPromise: Promise<string | null> | null = null;

const refreshAccessToken = async (): Promise<string | null> => {
  if (!refreshPromise) {
    refreshPromise = apiClient
      .post("/auth/refresh")
      .then((res) => {
        const nextToken = res.data?.accessToken;
        if (typeof nextToken === "string" && nextToken.length > 0) {
          setAccessToken(nextToken);
          return nextToken;
        }
        return null;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }

  return refreshPromise;
};

registerAccessTokenRefresher(refreshAccessToken);

apiClient.interceptors.request.use((config) => {
  if (typeof window !== "undefined" && typeof window.location !== "undefined") {
    config.baseURL = getBaseApiUrl();
  }
  const token = getAccessToken();

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  // Defensively strip leading "/api" so that endpoints called with "/api/..." don't duplicate against baseURL
  if (config.url) {
    if (config.url.startsWith("/api/")) {
      config.url = config.url.substring(4);
    } else if (config.url === "/api") {
      config.url = "/";
    }
  }

  const url = config.url;

  if (isPlatformEndpoint(url)) {
    delete config.headers["x-workspace-id"];
    return config;
  }

  // Workspace-scoped requests require a valid active workspace ID
  let workspaceId = config.headers["x-workspace-id"] as string | undefined;
  if (!workspaceId) {
    const activeId = getActiveWorkspaceId();
    if (activeId) {
      workspaceId = activeId;
      config.headers["x-workspace-id"] = activeId;
    }
  }

  if (!workspaceId) {
    const error = new AxiosError(
      "No active workspace selected. A valid active workspace ID is required for workspace-scoped requests.",
      "ERR_MISSING_WORKSPACE_ID",
      config,
    );
    return Promise.reject(error);
  }

  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config as typeof error.config & { _retry?: boolean };
    const isPublicAuthRoute =
      typeof originalRequest?.url === "string" && isPublicAuthEndpoint(originalRequest.url);

    if (error.response?.status === 401 && originalRequest && !originalRequest._retry && !isPublicAuthRoute) {
      originalRequest._retry = true;

      try {
        const nextAccessToken = await refreshAccessToken();

        if (nextAccessToken) {
          setAccessToken(nextAccessToken);
          originalRequest.headers = originalRequest.headers ?? {};
          originalRequest.headers.Authorization = `Bearer ${nextAccessToken}`;
          return apiClient(originalRequest);
        }

        clearAccessToken();
        redirectToLogin();
      } catch {
        clearAccessToken();
        redirectToLogin();
      }
    }

    if (error.response?.status === 401) {
      clearAccessToken();
    }

    return Promise.reject(error);
  },
);
