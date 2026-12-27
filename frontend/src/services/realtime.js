import { DEMO, webSocketUrl } from './config';
import { getToken } from './identity';
import { syncClock } from '../utils/clock';

/**
 * Live events. Any number of components can listen to a destination; there is one socket and
 * one server subscription per destination, and both survive reconnects.
 */
const listeners = new Map(); // destination -> Set of callbacks
const statusListeners = new Set();
let status = 'connecting';
let client = null;
let starting = null;
const serverSubscriptions = new Map();

const setStatus = (next) => {
  if (next === status) return;
  status = next;
  statusListeners.forEach((listener) => listener(next));
};

const dispatch = (destination, event) => {
  if (event.serverTime) syncClock(event.serverTime);
  [...(listeners.get(destination) || [])].forEach((callback) => callback(event));
};

const subscribeOnServer = (destination) => {
  if (!client?.connected || serverSubscriptions.has(destination)) return;
  serverSubscriptions.set(
    destination,
    client.subscribe(destination, (frame) => dispatch(destination, JSON.parse(frame.body))),
  );
};

async function start() {
  if (DEMO) {
    const { onEvent } = await import('../demo/server');
    onEvent(dispatch);
    setStatus('live');
    return;
  }
  const { Client } = await import('@stomp/stompjs');
  client = new Client({
    brokerURL: webSocketUrl(),
    reconnectDelay: 3000,
    heartbeatIncoming: 10000,
    heartbeatOutgoing: 10000,
    beforeConnect: async () => {
      const token = await getToken();
      client.connectHeaders = token ? { Authorization: `Bearer ${token}` } : {};
    },
    onConnect: () => {
      serverSubscriptions.clear();
      [...listeners.keys()].forEach(subscribeOnServer);
      setStatus('live');
    },
    onWebSocketClose: () => {
      serverSubscriptions.clear();
      setStatus('offline');
    },
  });
  client.activate();
}

/** @returns a function that stops listening */
export function subscribe(destination, callback) {
  if (!listeners.has(destination)) listeners.set(destination, new Set());
  listeners.get(destination).add(callback);
  starting = starting || start();
  subscribeOnServer(destination);
  return () => {
    const callbacks = listeners.get(destination);
    if (!callbacks?.delete(callback) || callbacks.size) return;
    listeners.delete(destination);
    if (client?.connected) serverSubscriptions.get(destination)?.unsubscribe();
    serverSubscriptions.delete(destination);
  };
}

/** The server ties a socket to whoever opened it, so signing in or out needs a new one. */
export async function reconnect() {
  if (!client) return;
  await client.deactivate();
  client.activate();
}

export const connectionStatus = {
  get: () => status,
  subscribe: (listener) => {
    statusListeners.add(listener);
    return () => statusListeners.delete(listener);
  },
};
