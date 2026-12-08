import axios, {
  create,
  isAxiosError,
  type AxiosError,
  type InternalAxiosRequestConfig,
} from 'axios';

import { API_BASE_URL } from './config';
import { clearTokens, readTokens, writeTokens } from './storage';
import type { NativeUploadFile, Tokens } from './types';

interface RetryConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
  _tracked?: boolean;
}

const REQUEST_TIMEOUT_MS = 60_000;
const SLOW_REQUEST_MS = 5_000;

type AuthExpiredListener = () => void;
const authExpiredListeners = new Set<AuthExpiredListener>();

/** Subscribe to forced sign-out events when token refresh fails. */
export function onAuthExpired(listener: AuthExpiredListener): () => void {
  authExpiredListeners.add(listener);
  return () => {
    authExpiredListeners.delete(listener);
  };
}

function emitAuthExpired() {
  authExpiredListeners.forEach((listener) => listener());
}

type SlowNetworkListener = (isSlow: boolean) => void;
const slowNetworkListeners = new Set<SlowNetworkListener>();
let activeRequestCount = 0;
let slowTimer: ReturnType<typeof setTimeout> | null = null;
let isSlowNetwork = false;

function setSlowNetwork(next: boolean) {
  if (isSlowNetwork === next) return;
  isSlowNetwork = next;
  slowNetworkListeners.forEach((listener) => listener(next));
}

function trackRequestStart(config: RetryConfig) {
  if (config._tracked) return;
  config._tracked = true;
  activeRequestCount += 1;
  if (activeRequestCount === 1 && !slowTimer) {
    slowTimer = setTimeout(() => {
      slowTimer = null;
      if (activeRequestCount > 0) {
        setSlowNetwork(true);
      }
    }, SLOW_REQUEST_MS);
  }
}

function trackRequestEnd(config?: RetryConfig) {
  if (!config?._tracked) return;
  config._tracked = false;
  activeRequestCount = Math.max(0, activeRequestCount - 1);
  if (activeRequestCount === 0) {
    if (slowTimer) {
      clearTimeout(slowTimer);
      slowTimer = null;
    }
    setSlowNetwork(false);
  }
}

/** Subscribe to slow-network notifications (e.g. Render cold start taking >5s). */
export function subscribeSlowNetwork(listener: SlowNetworkListener): () => void {
  slowNetworkListeners.add(listener);
  listener(isSlowNetwork);
  return () => {
    slowNetworkListeners.delete(listener);
  };
}

function isPublicVerifyRequest(url?: string): boolean {
  return Boolean(url?.includes('/api/products/verify/'));
}

export const api = create({
  baseURL: API_BASE_URL,
  headers: { Accept: 'application/json' },
  timeout: REQUEST_TIMEOUT_MS,
});

api.interceptors.request.use(async (config) => {
  const trackedConfig = config as RetryConfig;
  trackRequestStart(trackedConfig);

  if (!isPublicVerifyRequest(config.url)) {
    const tokens = await readTokens();
    if (tokens?.access) {
      config.headers.Authorization = `Bearer ${tokens.access}`;
    }
  }
  return config;
});

let refreshRequest: Promise<string> | null = null;

api.interceptors.response.use(
  (response) => {
    trackRequestEnd(response.config as RetryConfig | undefined);
    return response;
  },
  async (error: AxiosError) => {
    const original = error.config as RetryConfig | undefined;
    trackRequestEnd(original);

    if (
      error.response?.status !== 401 ||
      !original ||
      original._retry ||
      isPublicVerifyRequest(original.url) ||
      original.url?.includes('/api/auth/refresh/')
    ) {
      return Promise.reject(error);
    }

    const tokens = await readTokens();
    if (!tokens?.refresh) {
      return Promise.reject(error);
    }

    const sentAuthHeader = original.headers?.Authorization;
    const sentBearer = typeof sentAuthHeader === 'string' ? sentAuthHeader : undefined;

    // Another concurrent request already completed a token refresh.
    if (tokens.access && sentBearer && sentBearer !== `Bearer ${tokens.access}`) {
      original._retry = true;
      original.headers.Authorization = `Bearer ${tokens.access}`;
      return api(original);
    }

    original._retry = true;
    try {
      refreshRequest ??= axios
        .post<Tokens>(
          `${API_BASE_URL}/api/auth/refresh/`,
          { refresh: tokens.refresh },
          { timeout: REQUEST_TIMEOUT_MS },
        )
        .then(async ({ data }) => {
          const nextTokens: Tokens = {
            access: data.access,
            refresh: data.refresh ?? tokens.refresh,
          };
          await writeTokens(nextTokens);
          return nextTokens.access;
        })
        .catch(async (refreshError) => {
          await clearTokens();
          emitAuthExpired();
          throw refreshError;
        })
        .finally(() => {
          refreshRequest = null;
        });

      const access = await refreshRequest;
      original.headers.Authorization = `Bearer ${access}`;
      return api(original);
    } catch (refreshError) {
      return Promise.reject(refreshError);
    }
  },
);

/** Return true when the server responded with HTTP 404 (not found). */
export function isNotFoundError(error: unknown): boolean {
  return isAxiosError(error) && error.response?.status === 404;
}

/** Extract a human-readable error message from Axios or standard errors. */
export function getApiErrorMessage(error: unknown): string {
  if (isAxiosError(error)) {
    const body: unknown = error.response?.data;
    if (typeof body === 'object' && body !== null && 'detail' in body) {
      const detail = body.detail;
      if (typeof detail === 'string') return detail;
    }
    if (typeof body === 'object' && body !== null) {
      for (const [field, value] of Object.entries(body)) {
        if (typeof value === 'string') return `${field}: ${value}`;
        if (Array.isArray(value) && typeof value[0] === 'string') {
          return `${field}: ${value[0]}`;
        }
      }
    }
    return error.message || 'The request could not be completed.';
  }
  return error instanceof Error ? error.message : 'Something went wrong.';
}

/** Append a file (React Native asset object or Web File/Blob) to FormData cleanly. */
export function appendUploadFile(
  body: FormData,
  fieldName: string,
  file: NativeUploadFile | File | Blob,
): void {
  body.append(fieldName, file as unknown as Blob);
}
