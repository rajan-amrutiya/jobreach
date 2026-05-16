/**
 * Safe fetch helpers — never throw on HTML error pages.
 * Always check Content-Type before parsing JSON.
 */

export async function safeJson(url, options = {}) {
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(5000), ...options });
    const ct = r.headers.get('content-type') || '';
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    if (!ct.includes('application/json')) throw new Error(`Expected JSON, got ${ct.split(';')[0]}`);
    return await r.json();
  } catch (err) {
    throw new Error(err.message || 'Network error');
  }
}

export async function postJson(url, body) {
  return safeJson(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

export async function checkBackend() {
  try {
    await safeJson('/api/status');
    return true;
  } catch {
    return false;
  }
}
