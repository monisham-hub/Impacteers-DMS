export async function dmsApi(path, { json, headers, ...options } = {}) {
  const response = await fetch('/api/' + path, {
    ...options,
    ...(json !== undefined ? { body: JSON.stringify(json) } : {}),
    headers: { ...(json !== undefined ? { 'Content-Type': 'application/json' } : {}), ...headers }
  });
  if (!response.ok) {
    const result = await response.json().catch(() => ({}));
    const error = new Error(result.error || 'The DMS server did not respond.');
    error.status = response.status;
    throw error;
  }
  return response;
}
