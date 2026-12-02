import { WATCH_API_BASE, WATCH_API_TIMEOUT_MS } from '@/watch/config';

export class WatchApiError extends Error {
  code: string;
  status: number;

  constructor(message: string, code = 'error', status = 0) {
    super(message);
    this.name = 'WatchApiError';
    this.code = code;
    this.status = status;
  }
}

type Options = {
  method?: 'GET' | 'POST';
  body?: unknown;
  token?: string;
};

type ApiResponse = {
  ok?: boolean;
  error?: string;
  message?: string;
  [key: string]: unknown;
};

function errorText(error: unknown): string {
  if (error instanceof WatchApiError) return error.message;
  if (error instanceof Error && error.name === 'AbortError') {
    return 'Сервер не ответил. Проверьте интернет и попробуйте ещё раз.';
  }
  return 'Не удалось связаться с сервером. Проверьте интернет.';
}

export async function apiRequest<T = ApiResponse>(
  path: string,
  options: Options = {}
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), WATCH_API_TIMEOUT_MS);
  try {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (options.body !== undefined) headers['Content-Type'] = 'application/json';
    if (options.token) headers.Authorization = `Bearer ${options.token}`;

    const response = await fetch(`${WATCH_API_BASE}${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: controller.signal,
    });

    const text = await response.text();
    let data: ApiResponse = {};
    if (text) {
      try {
        data = JSON.parse(text) as ApiResponse;
      } catch {
        throw new WatchApiError('Сервер ответил непонятно.', 'bad_response', response.status);
      }
    }

    if (!response.ok || data.ok === false) {
      throw new WatchApiError(
        data.message || 'Сервер отклонил запрос.',
        data.error || `http_${response.status}`,
        response.status
      );
    }
    return data as T;
  } catch (error) {
    throw error instanceof WatchApiError
      ? error
      : new WatchApiError(errorText(error));
  } finally {
    clearTimeout(timer);
  }
}
