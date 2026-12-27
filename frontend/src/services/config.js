/** Demo mode runs the whole app against an in-browser backend (src/demo). */
export const DEMO = process.env.REACT_APP_DEMO_MODE === 'true';

/** Where the backend lives. Empty means the same host that serves the app. */
export const API_URL = (process.env.REACT_APP_API_URL || '').replace(/\/$/, '');

/** Uploaded pictures are stored as "/uploads/…" on the backend's host. */
export const assetUrl = (url) => (url && url.startsWith('/uploads/') ? API_URL + url : url);

export const webSocketUrl = () => {
  const base = new URL(API_URL || window.location.origin, window.location.origin);
  base.protocol = base.protocol === 'https:' ? 'wss:' : 'ws:';
  base.pathname = '/ws';
  return base.toString();
};
