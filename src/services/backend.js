// NATURENAV Real-Time Backend Client
// Automatically syncs with /api/* (server/index.js) when running,
// and degrades gracefully to device localStorage if the backend server is offline.

async function apiReq(url, options = {}, timeoutMs = 4500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
    });
    if (!res.ok) {
      const errBody = await res.json().catch(() => ({}));
      throw new Error(errBody.error || `HTTP ${res.status}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

export const backendApi = {
  health: () => apiReq('/api/health', {}, 2500),
  bootstrap: () => apiReq('/api/bootstrap', {}, 3500),
  createSubmission: (submission) =>
    apiReq('/api/submissions', { method: 'POST', body: JSON.stringify(submission) }),
  updateSubmission: (id, patch) =>
    apiReq(`/api/submissions/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
  deleteSubmission: (id) =>
    apiReq(`/api/submissions/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  savePatch: (facilityId, patch) =>
    apiReq(`/api/patches/${encodeURIComponent(facilityId)}`, {
      method: 'POST',
      body: JSON.stringify(patch),
    }),
  createReport: (report) =>
    apiReq('/api/reports', { method: 'POST', body: JSON.stringify(report) }),
  updateReport: (id, patch) =>
    apiReq(`/api/reports/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
  saveFavourites: (favourites) =>
    apiReq('/api/favourites', { method: 'PUT', body: JSON.stringify({ favourites }) }),
  saveVisited: (visited) =>
    apiReq('/api/visited', { method: 'PUT', body: JSON.stringify({ visited }) }),
};
