import { API_URL, DEMO } from './config';
import { getToken } from './identity';

export class ApiError extends Error {
  constructor(message, status, data) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

const FALLBACK_MESSAGES = {
  401: 'Please sign in to continue.',
  403: "You don't have access to this.",
  404: "That couldn't be found. It may have been removed.",
  413: 'That file is too large. Choose one under 10 MB.',
  502: 'The auction server is not responding. Try again in a moment.',
  503: 'The auction server is not responding. Try again in a moment.',
  504: 'The auction server took too long to answer. Try again in a moment.',
};

/**
 * The one place requests leave the app.
 * @param body an object (sent as JSON) or FormData
 */
export async function http(method, path, body) {
  if (DEMO) {
    const { handle } = await import('../demo/server');
    const { status, data } = await handle(method, path, body);
    if (status >= 400) throw new ApiError(data?.message || FALLBACK_MESSAGES[status], status, data);
    return data;
  }

  const headers = {};
  const token = await getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body && !(body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(API_URL + path, { method, headers, body });
  } catch {
    throw new ApiError("Can't reach the auction server. Check your connection and try again.", 0);
  }

  const text = await response.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    // Not JSON: an error page from a proxy, or the app's own index.html
    if (response.ok) throw new ApiError('The auction server sent an unexpected answer.', response.status);
  }
  if (!response.ok) {
    throw new ApiError(
      data?.message || FALLBACK_MESSAGES[response.status] || 'Something went wrong. Try again.',
      response.status,
      data,
    );
  }
  return data;
}
