export type OnlineErrorKind = 'offline' | 'timeout' | 'not-found' | 'bad-key' | 'rate-limit' | 'bad-response' | 'no-key';

export class OnlineError extends Error {
  constructor(public kind: OnlineErrorKind, message: string) {
    super(message);
    this.name = 'OnlineError';
  }
}

export const ONLINE_MESSAGES: Record<OnlineErrorKind, string> = {
  offline: "You're offline. Using the offline estimate.",
  timeout: 'The lookup took too long. Using the offline estimate.',
  'not-found': 'No match found online.',
  'bad-key': 'The API key was rejected. Check it in Settings.',
  'rate-limit': 'The free quota is used up for now. Try again later.',
  'bad-response': 'The online answer could not be read. Using the offline estimate.',
  'no-key': 'Add a Gemini API key in Settings to use online estimates.',
};

export type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;

/** fetch with a timeout, mapping network failures to OnlineError. Never logs request bodies or headers. */
export async function fetchWithTimeout(fetchImpl: FetchLike, url: string, init: RequestInit, timeoutMs: number): Promise<Response> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new OnlineError('offline', ONLINE_MESSAGES.offline);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetchImpl(url, { ...init, signal: ctrl.signal });
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw new OnlineError('timeout', ONLINE_MESSAGES.timeout);
    throw new OnlineError('offline', ONLINE_MESSAGES.offline);
  } finally {
    clearTimeout(timer);
  }
}
