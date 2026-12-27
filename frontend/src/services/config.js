/** Demo mode runs the whole app against an in-browser backend (src/demo). */
export const DEMO = process.env.REACT_APP_DEMO_MODE === 'true';

/** Where the backend lives. Empty means the same host that serves the app. */
export const API_URL = (process.env.REACT_APP_API_URL || '').replace(/\/$/, '');

/** Uploaded pictures are stored as "/uploads/…" on the backend's host. */
export const assetUrl = (url) => (url && url.startsWith('/uploads/') ? API_URL + url : url);

// `npm start` keeps /ws for its own reloads, so live updates go straight to the local backend
const LIVE_URL = API_URL || (process.env.NODE_ENV === 'development' ? 'http://localhost:8081' : '');

export const webSocketUrl = () => {
  const base = new URL(LIVE_URL || window.location.origin);
  base.protocol = base.protocol === 'https:' ? 'wss:' : 'ws:';
  base.pathname = '/ws';
  return base.toString();
};
