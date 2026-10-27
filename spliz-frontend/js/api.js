/*
 * Spliz API adapter
 * The UI ships in demo mode so it runs before the Spring Boot API is ready.
 * Set window.SPLIZ_API_BASE_URL or use Settings → Backend connection to point
 * it at the API. Endpoints follow the project blueprint in the README.
 */
const DEFAULT_API_BASE = 'http://localhost:8080/api';

export function getApiBase() {
  return (localStorage.getItem('spliz_api_base') || localStorage.getItem('fairshare_api_base') || window.SPLIZ_API_BASE_URL || DEFAULT_API_BASE).replace(/\/$/, '');
}

export function isApiMode() {
  return localStorage.getItem('spliz_mode') === 'api';
}

export function setApiMode(enabled, baseUrl) {
  if (baseUrl) localStorage.setItem('spliz_api_base', baseUrl.replace(/\/$/, ''));
  localStorage.setItem('spliz_mode', enabled ? 'api' : 'demo');
}

export async function apiRequest(path, options = {}) {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch(`${getApiBase()}${path.startsWith('/') ? path : `/${path}`}`, {
      ...options,
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) }
    });
    if (!response.ok) {
      let detail = `Request failed (${response.status})`;
      try {
        const body = await response.json();
        detail = body.message || body.detail || detail;
      } catch { /* response had no JSON body */ }
      throw new Error(detail);
    }
    if (response.status === 204) return null;
    return response.json();
  } finally {
    window.clearTimeout(timeout);
  }
}

export async function testApiConnection(baseUrl) {
  const oldBase = localStorage.getItem('spliz_api_base') || localStorage.getItem('fairshare_api_base');
  if (baseUrl) localStorage.setItem('spliz_api_base', baseUrl.replace(/\/$/, ''));
  try {
    // GET /groups is part of the documented project API and doubles as a lightweight health check.
    await apiRequest('/groups');
    return true;
  } catch (error) {
    if (oldBase) localStorage.setItem('spliz_api_base', oldBase);
    else localStorage.removeItem('spliz_api_base');
    throw error;
  }
}
