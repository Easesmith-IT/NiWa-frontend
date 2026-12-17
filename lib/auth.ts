import { getBaseApiUrl } from "./api/base-url";

const LEGACY_ACCESS_TOKEN_KEY = "niwa.accessToken";

let inMemoryAccessToken: string | null = null;
let tokenRefresher: (() => Promise<string | null>) | null = null;
let bootstrapRefreshPromise: Promise<string | null> | null = null;

const purgeLegacyStoredToken = () => {
  if (typeof window !== "undefined" && window.localStorage) {
    try {
      window.localStorage.removeItem(LEGACY_ACCESS_TOKEN_KEY);
    } catch {
      // Ignore storage access errors in restricted contexts
    }
  }
};

export const getAccessToken = (): string | null => {
  purgeLegacyStoredToken();
  return inMemoryAccessToken;
};

export const setAccessToken = (token: string) => {
  inMemoryAccessToken = typeof token === "string" && token.length > 0 ? token : null;
  purgeLegacyStoredToken();
};

export const clearAccessToken = () => {
  inMemoryAccessToken = null;
  purgeLegacyStoredToken();
};

export const registerAccessTokenRefresher = (refresher: () => Promise<string | null>) => {
  tokenRefresher = refresher;
};

/**
 * Hydrates the in-memory access token on page reload using the HttpOnly refreshToken cookie.
 * Deduplicates concurrent bootstrap attempts across components.
 */
export const ensureAccessToken = async (): Promise<string | null> => {
  if (inMemoryAccessToken) {
    return inMemoryAccessToken;
  }

  purgeLegacyStoredToken();

  if (!bootstrapRefreshPromise) {
    bootstrapRefreshPromise = (async () => {
      try {
        if (tokenRefresher) {
          const refreshed = await tokenRefresher();
          if (refreshed) {
            setAccessToken(refreshed);
            return refreshed;
          }
          return null;
        }

        if (typeof fetch === "undefined") {
          return null;
        }

        const baseUrl = getBaseApiUrl().replace(/\/$/, "");
        const res = await fetch(`${baseUrl}/auth/refresh`, {
          method: "POST",
          credentials: "include",
        });
        if (!res.ok) {
          return null;
        }
        const data = (await res.json()) as { accessToken?: unknown };
        const nextToken =
          typeof data?.accessToken === "string" && data.accessToken.length > 0
            ? data.accessToken
            : null;
        if (nextToken) {
          setAccessToken(nextToken);
        }
        return nextToken;
      } catch {
        return null;
      } finally {
        bootstrapRefreshPromise = null;
      }
    })();
  }

  return bootstrapRefreshPromise;
};

export const redirectToLogin = () => {
  if (typeof window === "undefined") {
    return;
  }

  const next = window.location.pathname + window.location.search;
  window.location.href = `/login?next=${encodeURIComponent(next)}`;
};
