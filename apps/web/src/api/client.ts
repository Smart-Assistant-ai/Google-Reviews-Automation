import type { ApiErrorBody, SessionResponse } from '@replypilot/shared';
import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios';

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
    readonly fields?: { path: string; message: string }[],
    readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

// The browser knows when it has no connection, which is the usual reason a request never arrives.
const isOffline = () => typeof navigator !== 'undefined' && navigator.onLine === false;

function toApiError(error: AxiosError<ApiErrorBody>): ApiError {
  const body = error.response?.data?.error;
  if (body) {
    return new ApiError(body.message, error.response!.status, body.code, body.fields, body.details);
  }
  if (!error.response && isOffline()) {
    return new ApiError(
      "You're offline. Please check your internet connection and try again.",
      0,
      'offline',
    );
  }
  return new ApiError(
    'Could not reach the server. Please try again.',
    error.response?.status ?? 0,
    'network_error',
  );
}

export const http = axios.create({ baseURL: '/api/v1', withCredentials: true });

// The access token lives only in memory, so a script injected into the page can't read it from
// storage. The refresh token is in a cookie that JavaScript can't see at all.
let accessToken: string | null = null;
let onSessionLost: () => void = () => {};
// Goes up each time the session here ends. A refresh that started before can't put its token back
// afterwards, while a login after the end still sets its own.
let sessionEnds = 0;

export const setAccessToken = (token: string | null) => {
  if (token === null) sessionEnds += 1;
  accessToken = token;
};
export const setSessionLostHandler = (handler: () => void) => {
  onSessionLost = handler;
};

// Access taken away while a page was open: the person was removed from the workspace, or a
// location was taken off their list. Every request that hits it reports it to one handler (see
// AccessWatcher), so each screen reacts the same way.
export interface AccessLoss {
  code: 'access_removed' | 'location_access_removed';
  message: string;
  // The workspace the request was for, read from its address.
  workspaceId: string | null;
}
let onAccessLost: (loss: AccessLoss) => void = () => {};
export const setAccessLostHandler = (handler: (loss: AccessLoss) => void) => {
  onAccessLost = handler;
};
const workspaceOf = (url: string | undefined) =>
  /\/workspaces\/([0-9a-f-]{36})(?:\/|$)/i.exec(url ?? '')?.[1] ?? null;

http.interceptors.request.use((config) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
  // Which session sent it, so a retry never goes out under a session that started later.
  (config as RetriableConfig).sessionEnds = sessionEnds;
  return config;
});

type RetriableConfig = InternalAxiosRequestConfig & { retried?: boolean; sessionEnds?: number };

let refreshing: Promise<SessionResponse> | null = null;

// Requests that fail together share one refresh, because each refresh replaces the token.
export function refreshSession(): Promise<SessionResponse> {
  const endsBefore = sessionEnds;
  refreshing ??= http
    .post<SessionResponse>('/auth/refresh')
    .then((res) => {
      if (sessionEnds === endsBefore) accessToken = res.data.accessToken;
      return res.data;
    })
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

// A 401 from these means something else, such as a wrong password, so refreshing wouldn't help.
const NEVER_REFRESH =
  /\/auth\/(refresh|login|signup|logout|forgot-password|reset-password|verify-email)$/;

http.interceptors.response.use(undefined, async (error: AxiosError<ApiErrorBody>) => {
  const config = error.config as RetriableConfig | undefined;
  if (
    error.response?.status === 401 &&
    // A wrong password while logged in, such as when changing it, says so with this code. The
    // login is fine, so refreshing it and sending the request again would only fail again.
    error.response.data?.error?.code !== 'invalid_credentials' &&
    config &&
    !config.retried &&
    !NEVER_REFRESH.test(config.url ?? '')
  ) {
    config.retried = true;
    try {
      await refreshSession();
    } catch {
      accessToken = null;
      onSessionLost();
      throw toApiError(error);
    }
    // The session that sent it ended while the refresh ran, maybe with someone else logged in since.
    // Sent again now, it would act for the wrong session, so it fails instead.
    if (config.sessionEnds !== sessionEnds) throw toApiError(error);
    return http.request(config);
  }
  // A refresh failure reaches here too, already converted on the way out of the retry above.
  const failure = error instanceof ApiError ? error : toApiError(error);
  if (failure.code === 'access_removed' || failure.code === 'location_access_removed') {
    onAccessLost({
      code: failure.code,
      message: failure.message,
      workspaceId: workspaceOf(config?.url),
    });
  }
  throw failure;
});

export const api = {
  get: <T>(path: string, params?: object) => http.get<T>(path, { params }).then((res) => res.data),
  post: <T>(path: string, body?: object) => http.post<T>(path, body ?? {}).then((res) => res.data),
  put: <T>(path: string, body?: object) => http.put<T>(path, body ?? {}).then((res) => res.data),
  patch: <T>(path: string, body?: object) =>
    http.patch<T>(path, body ?? {}).then((res) => res.data),
  delete: <T>(path: string, body?: object) =>
    http.delete<T>(path, { data: body ?? {} }).then((res) => res.data),
};
