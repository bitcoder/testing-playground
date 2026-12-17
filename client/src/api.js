import { readBugs } from './bugs.jsx';

function sessionId() {
  try {
    let id = localStorage.getItem('playground.session');
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem('playground.session', id);
    }
    return id;
  } catch {
    return (sessionId.fallback ??= crypto.randomUUID());
  }
}

// Returns { ok, status, data }. 4xx responses are normal results (validation errors);
// network failures and 5xx raise the page-wide "api-error" banner instead of throwing.
export async function api(path, { method = 'GET', body, token } = {}) {
  try {
    const res = await fetch('/api' + path, {
      method,
      headers: {
        'Content-Type': 'application/json',
        'X-Session-Id': sessionId(),
        'X-Planted-Bugs': readBugs() ? 'on' : 'off',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const data = res.status === 204 ? null : await res.json().catch(() => null);
    if (res.status >= 500) throw new Error(data?.message || `Server error (${res.status})`);
    return { ok: res.ok, status: res.status, data };
  } catch (e) {
    window.dispatchEvent(new CustomEvent('api-error', { detail: e.message || 'API unreachable' }));
    return { ok: false, status: 0, data: { message: 'The server could not be reached.' } };
  }
}
