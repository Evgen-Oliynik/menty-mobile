import { deviceInfo } from './device';
import type {
  AuthResponse,
  ErrorResponse,
  RefreshRequest,
  TokenPair,
} from './generated/model';
import { clearTokens, loadTokens, saveTokens } from './token-store';

// The mutator behind every generated request. It must not import
// `generated/endpoints`, which imports it: hence the two `/auth` paths here.

/** What a failed request throws: the API's error body. */
export class ApiError extends Error implements ErrorResponse {
  constructor(
    readonly statusCode: number,
    readonly code: string,
    message: string,
    readonly details?: ErrorResponse['details'],
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/** A request still unanswered after this long is aborted, like an offline one. */
export const REQUEST_TIMEOUT_MS = 10_000;

/** A response whose body has been read, all inside the timeout. */
type Answer = { ok: boolean; status: number; text: string };

const send = async (
  path: string,
  init: RequestInit,
  accessToken?: string,
): Promise<Answer> => {
  // Expo inlines this only when it is written out in full.
  const baseUrl = process.env.EXPO_PUBLIC_API_URL;
  if (!baseUrl) {
    throw new Error('EXPO_PUBLIC_API_URL is not set: see .env.example');
  }
  const headers = new Headers(init.headers);
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(`${baseUrl.replace(/\/+$/, '')}${path}`, {
      ...init,
      headers,
      signal: controller.signal,
    });
    // The timer keeps running until the body has arrived too.
    const text = await response.text();
    return { ok: response.ok, status: response.status, text };
  } finally {
    clearTimeout(timer);
  }
};

const read = <T>(response: Answer): T => {
  const { text } = response;
  if (response.ok) return (text ? JSON.parse(text) : undefined) as T;

  let body: Partial<ErrorResponse> = {};
  try {
    body = JSON.parse(text) as Partial<ErrorResponse>;
  } catch {
    // Not our error body, such as a proxy's HTML page.
  }
  throw new ApiError(
    response.status,
    body.code ?? 'unknown_error',
    body.message ?? `Request failed with status ${response.status}`,
    body.details,
  );
};

const post = async <T>(path: string, body: object): Promise<T> =>
  read<T>(
    await send(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  );

const signInAnonymously = async (): Promise<TokenPair> => {
  const session = await post<AuthResponse>('/auth/anonymous', deviceInfo());
  await saveTokens(session);
  return session;
};

const replacedListeners = new Set<() => void>();

/**
 * Calls `listener` when the server ended the session and a new anonymous
 * one took its place: whatever was cached belongs to another user. A normal
 * refresh does not call it. Returns the way to unsubscribe.
 */
export const onSessionReplaced = (listener: () => void): (() => void) => {
  replacedListeners.add(listener);
  return () => {
    replacedListeners.delete(listener);
  };
};

// One sign-in or refresh at a time, shared by every request that needs it:
// two refreshes with one token read as theft and revoke the session.
let pending: Promise<TokenPair> | null = null;

const exclusive = (work: () => Promise<TokenPair>): Promise<TokenPair> =>
  (pending ??= work().finally(() => {
    pending = null;
  }));

/** The stored tokens, after an anonymous sign-in if there are none. */
export const ensureSession = async (): Promise<TokenPair> =>
  (await loadTokens()) ??
  exclusive(async () => (await loadTokens()) ?? signInAnonymously());

const renewSession = (rejected: TokenPair): Promise<TokenPair> =>
  exclusive(async () => {
    const current = await loadTokens();
    if (!current) return signInAnonymously();
    // Another request already renewed while this one was in flight.
    if (current.accessToken !== rejected.accessToken) return current;

    try {
      const body: RefreshRequest = { refreshToken: current.refreshToken };
      const next = await post<TokenPair>('/auth/refresh', body);
      // Stored before use: the old refresh token is already spent.
      await saveTokens(next);
      return next;
    } catch (error) {
      const sessionIsOver =
        error instanceof ApiError &&
        (error.code === 'refresh_token_reused' ||
          error.code === 'invalid_refresh_token');
      // Anything else (offline, 429, 500) keeps the tokens for a later try.
      if (!sessionIsOver) throw error;
      await clearTokens();
      const session = await signInAnonymously();
      replacedListeners.forEach((listener) => listener());
      return session;
    }
  });

export const http = async <T>(
  path: string,
  init: RequestInit = {},
): Promise<T> => {
  // `/auth/*` is public: no token, and a 401 there is the answer itself.
  if (path.startsWith('/auth/')) return read<T>(await send(path, init));

  const tokens = await ensureSession();
  let response = await send(path, init, tokens.accessToken);
  if (response.status === 401) {
    const renewed = await renewSession(tokens);
    response = await send(path, init, renewed.accessToken);
  }
  return read<T>(response);
};
