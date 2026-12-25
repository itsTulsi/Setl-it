export class ApiError extends Error {
  status: number;
  code?: string;
  fieldErrors?: Record<string, string>;

  constructor(status: number, message: string, code?: string, fieldErrors?: Record<string, string>) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

export const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';

export function getStoredToken(): string | null {
  return localStorage.getItem('setlit_auth_token') || sessionStorage.getItem('setlit_auth_token');
}

export function setStoredToken(token: string | null, rememberMe = true): void {
  if (token) {
    if (rememberMe) {
      localStorage.setItem('setlit_auth_token', token);
      sessionStorage.removeItem('setlit_auth_token');
    } else {
      sessionStorage.setItem('setlit_auth_token', token);
      localStorage.removeItem('setlit_auth_token');
    }
  } else {
    localStorage.removeItem('setlit_auth_token');
    sessionStorage.removeItem('setlit_auth_token');
  }
}

export function getCsrfTokenFromCookie(): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

async function ensureCsrfCookie(): Promise<string | null> {
  const existing = getCsrfTokenFromCookie();
  if (existing) return existing;
  try {
    await fetch(`${API_BASE_URL}/auth/csrf`, {
      method: 'GET',
      credentials: 'include',
    });
  } catch {
    // Let the main request surface network errors cleanly
  }
  return getCsrfTokenFromCookie();
}

export async function apiClient<T = any>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const url = endpoint.startsWith('http') ? endpoint : `${API_BASE_URL}${endpoint.startsWith('/') ? '' : '/'}${endpoint}`;
  const method = (options.method || 'GET').toUpperCase();
  const isWrite = method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS';

  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }

  const token = getStoredToken();
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  if (isWrite && !token && !headers.has('X-XSRF-TOKEN')) {
    const csrfToken = await ensureCsrfCookie();
    if (csrfToken) {
      headers.set('X-XSRF-TOKEN', csrfToken);
    }
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 30000);
  if (options.signal) {
    options.signal.addEventListener('abort', () => controller.abort(), { once: true });
  }

  let response: Response;
  try {
    response = await fetch(url, {
      ...options,
      method,
      headers,
      credentials: 'include',
      signal: controller.signal,
    });
  } catch (err: any) {
    clearTimeout(timeoutId);
    if (err?.name === 'AbortError') {
      throw new ApiError(0, 'Request timed out. Please check your connection and try again.', 'TIMEOUT');
    }
    throw new ApiError(0, 'Unable to reach the Setl-it backend server.', 'NETWORK_ERROR');
  }
  clearTimeout(timeoutId);

  if (response.status === 204) {
    return {} as T;
  }

  const contentType = response.headers.get('content-type') || '';
  const isJson = contentType.includes('application/json');
  const isCsv = contentType.includes('text/csv');

  if (isCsv) {
    return (await response.text()) as unknown as T;
  }

  let data: any = null;
  if (isJson) {
    try {
      data = await response.json();
    } catch {
      data = null;
    }
  } else {
    data = await response.text();
  }

  if (!response.ok) {
    const isBackendMissing = !isJson && (response.status >= 500 || response.status === 404);
    const errorMsg = isBackendMissing
      ? 'Unable to reach the Setl-it backend API. Click "Use demo" to preview in your browser.'
      : data?.message || response.statusText || 'Request failed';
    const errorCode = isBackendMissing
      ? 'SERVICE_UNAVAILABLE'
      : data?.code || (response.status === 401 ? 'UNAUTHORIZED' : response.status === 403 ? 'FORBIDDEN' : 'API_ERROR');
    const fieldErrors = data?.fieldErrors;
    throw new ApiError(response.status, errorMsg, errorCode, fieldErrors);
  }

  if (!isJson) {
    throw new ApiError(
      503,
      'Backend API is not connected to this host. Click "Use demo" to explore offline.',
      'SERVICE_UNAVAILABLE'
    );
  }

  return data as T;
}
