/*
 * Spliz shared API client
 * Connects frontend screens to the Spring Boot REST backend.
 */

const DEFAULT_API_BASE = 'http://localhost:8080/api';
const TOKEN_KEY = 'spliz_auth_token';
const USER_KEY = 'spliz_auth_user';
const BASE_URL_KEY = 'spliz_api_base';
const MODE_KEY = 'spliz_mode';

export class ApiError extends Error {
  constructor(message, { status = 0, code = 'ERROR', fieldErrors = {}, raw = null } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors || {};
    this.raw = raw;
  }
}

export function getApiBase() {
  const custom = localStorage.getItem(BASE_URL_KEY) || window.SPLIZ_API_BASE_URL;
  return (custom || DEFAULT_API_BASE).replace(/\/$/, '');
}

export function setApiBase(url) {
  if (url) {
    localStorage.setItem(BASE_URL_KEY, url.trim().replace(/\/$/, ''));
  } else {
    localStorage.removeItem(BASE_URL_KEY);
  }
}

export function getAuthToken() {
  return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY) || null;
}

export function setAuthToken(token, remember = true) {
  if (!token) {
    clearAuthToken();
    return;
  }
  if (remember) {
    localStorage.setItem(TOKEN_KEY, token);
    sessionStorage.removeItem(TOKEN_KEY);
  } else {
    sessionStorage.setItem(TOKEN_KEY, token);
    localStorage.removeItem(TOKEN_KEY);
  }
}

export function clearAuthToken() {
  localStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
  sessionStorage.removeItem(USER_KEY);
}

export function getCachedUser() {
  try {
    const raw = localStorage.getItem(USER_KEY) || sessionStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setCachedUser(user, remember = true) {
  if (!user) {
    localStorage.removeItem(USER_KEY);
    sessionStorage.removeItem(USER_KEY);
    return;
  }
  const serialized = JSON.stringify(user);
  if (remember) {
    localStorage.setItem(USER_KEY, serialized);
    sessionStorage.removeItem(USER_KEY);
  } else {
    sessionStorage.setItem(USER_KEY, serialized);
    localStorage.removeItem(USER_KEY);
  }
}

export function isApiMode() {
  // Default to API mode if an auth token is stored, otherwise check explicit mode setting
  const explicit = localStorage.getItem(MODE_KEY);
  if (explicit === 'demo') return false;
  return true; // Default to API mode for real backend integration
}

export function setApiMode(enabled, baseUrl) {
  if (baseUrl) setApiBase(baseUrl);
  localStorage.setItem(MODE_KEY, enabled ? 'api' : 'demo');
}

/**
 * Get cookie value by name (used for CSRF token support if enabled)
 */
function getCookie(name) {
  const value = `; ${document.cookie}`;
  const parts = value.split(`; ${name}=`);
  if (parts.length === 2) return parts.pop().split(';').shift();
  return null;
}

/**
 * Core HTTP client for backend REST communication.
 * Includes credentials for session cookies, Bearer token header, CSRF header,
 * 12s timeout, and standardized error translation.
 */
export async function apiRequest(path, options = {}) {
  const controller = new AbortController();
  const timeoutMs = options.timeoutMs || 12000;
  const timeoutId = window.setTimeout(() => controller.abort(), timeoutMs);

  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  const url = `${getApiBase()}${cleanPath}`;

  const headers = {
    'Accept': 'application/json',
    ...(options.headers || {})
  };

  // If request has a body and Content-Type isn't set, default to application/json
  if (options.body && !(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  // Attach JWT Bearer token if present
  const token = getAuthToken();
  if (token && !headers['Authorization']) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  // Attach CSRF header if XSRF-TOKEN cookie is set
  const csrfToken = getCookie('XSRF-TOKEN');
  if (csrfToken && !headers['X-XSRF-TOKEN']) {
    headers['X-XSRF-TOKEN'] = csrfToken;
  }

  try {
    const response = await fetch(url, {
      ...options,
      headers,
      credentials: 'include', // send session cookies across origins
      signal: controller.signal
    });

    // 204 No Content
    if (response.status === 204) {
      return null;
    }

    const contentType = response.headers.get('content-type') || '';

    // Handle CSV or non-JSON text response
    if (contentType.includes('text/csv') || options.responseType === 'text') {
      if (!response.ok) {
        throw new ApiError(`Export failed with status ${response.status}`, { status: response.status, code: 'EXPORT_FAILED' });
      }
      return await response.text();
    }

    // Handle Blob response
    if (options.responseType === 'blob') {
      if (!response.ok) {
        throw new ApiError(`Download failed with status ${response.status}`, { status: response.status, code: 'DOWNLOAD_FAILED' });
      }
      return await response.blob();
    }

    // Parse JSON response body if present
    let data = null;
    try {
      const text = await response.text();
      data = text ? JSON.parse(text) : null;
    } catch {
      data = null;
    }

    if (!response.ok) {
      const status = response.status;
      const code = data?.code || (status === 401 ? 'UNAUTHORIZED' : status === 403 ? 'FORBIDDEN' : status === 404 ? 'NOT_FOUND' : status === 409 ? 'CONFLICT' : status === 429 ? 'RATE_LIMITED' : 'ERROR');
      let message = data?.message || data?.detail;

      if (!message) {
        if (status === 401) message = 'Full authentication is required to access this resource';
        else if (status === 403) message = 'You do not have permission to perform this action';
        else if (status === 404) message = 'The requested resource was not found';
        else if (status === 409) message = 'A conflict occurred with existing records';
        else if (status === 429) message = 'Too many requests. Please wait a moment and try again';
        else if (status >= 500) message = 'The server encountered an unexpected error. Please try again later';
        else message = `Request failed (${status})`;
      }

      const fieldErrors = data?.fieldErrors || {};
      throw new ApiError(message, { status, code, fieldErrors, raw: data });
    }

    return data;
  } catch (err) {
    if (err.name === 'AbortError') {
      throw new ApiError('Request timed out after 12 seconds. Please check your backend connection.', { status: 408, code: 'TIMEOUT' });
    }
    if (err instanceof ApiError) {
      throw err;
    }
    // Network / CORS failure
    throw new ApiError(err.message || 'Network connection failed. Verify that the Spring Boot backend is running on port 8080.', { status: 0, code: 'NETWORK_ERROR' });
  } finally {
    window.clearTimeout(timeoutId);
  }
}

/**
 * Test connectivity to the backend using the public GET /api/health endpoint.
 */
export async function testApiConnection(baseUrl) {
  const originalBase = localStorage.getItem(BASE_URL_KEY);
  if (baseUrl) {
    setApiBase(baseUrl);
  }

  try {
    const data = await apiRequest('/health', { timeoutMs: 5000 });
    return {
      ok: true,
      data,
      message: `Backend reachable at ${getApiBase()} (Health status: ${data?.status || 'UP'}). Note: Health check confirms reachability; private endpoints require authentication.`
    };
  } catch (err) {
    if (originalBase) localStorage.setItem(BASE_URL_KEY, originalBase);
    else localStorage.removeItem(BASE_URL_KEY);
    throw err;
  }
}
