/** Errors are typed so the UI can say something useful instead of "something went wrong". */
export type HttpErrorKind = 'offline' | 'timeout' | 'rate-limited' | 'unavailable' | 'bad-response';

export class HttpError extends Error {
  constructor(
    readonly kind: HttpErrorKind,
    message: string,
  ) {
    super(message);
    this.name = 'HttpError';
  }
}

interface FetchOptions {
  signal?: AbortSignal;
  timeoutMs?: number;
  init?: RequestInit;
}

/** fetch + timeout + JSON parsing. A caller's abort is re-thrown untouched, so it is never shown as an error. */
export async function fetchJson<T>(url: string, { signal, timeoutMs = 12_000, init }: FetchOptions = {}): Promise<T> {
  const timeout = AbortSignal.timeout(timeoutMs);
  const combined = signal ? AbortSignal.any([signal, timeout]) : timeout;

  let response: Response;
  try {
    response = await fetch(url, { ...init, signal: combined });
  } catch (error) {
    if (signal?.aborted) throw error;
    if (timeout.aborted) throw new HttpError('timeout', 'The service took too long to answer.');
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      throw new HttpError('offline', 'You appear to be offline.');
    }
    throw new HttpError('unavailable', 'The service could not be reached.');
  }

  if (response.status === 429) throw new HttpError('rate-limited', 'The free limit for this service was reached.');
  if (!response.ok) throw new HttpError('unavailable', `The service answered with an error (${response.status}).`);

  try {
    return (await response.json()) as T;
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new HttpError('bad-response', 'The service sent an answer that could not be read.');
  }
}

export const isAbort = (error: unknown): boolean => error instanceof DOMException && error.name === 'AbortError';

export const errorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : 'Something unexpected went wrong.';
