import { useSyncExternalStore } from 'react';

/** Auctions end on the server's clock, which a visitor's device may disagree with. */
let offset = 0;
export const syncClock = (serverTime) => {
  const measured = Date.parse(serverTime) - Date.now();
  if (!Number.isNaN(measured)) offset = Math.abs(measured) < 1000 ? 0 : measured;
};
export const serverNow = () => Date.now() + offset;

// One timer for every countdown on the page
let tick = Math.floor(serverNow() / 1000);
let timer = null;
const listeners = new Set();
const subscribe = (listener) => {
  listeners.add(listener);
  timer = timer || setInterval(() => {
    tick = Math.floor(serverNow() / 1000);
    listeners.forEach((notify) => notify());
  }, 250);
  return () => {
    listeners.delete(listener);
    if (!listeners.size) {
      clearInterval(timer);
      timer = null;
    }
  };
};

const never = () => () => {};

/** Milliseconds until a time, updated every second. Pass running=false to stop the clock. */
export function useTimeLeft(endTime, running = true) {
  useSyncExternalStore(running ? subscribe : never, () => (running ? tick : 0));
  return Date.parse(endTime) - serverNow();
}

/** How an auctioneer would put it. */
export const callFor = (auction, timeLeft) => {
  if (auction.status === 'ENDED') return auction.winnerId ? 'sold' : 'unsold';
  if (auction.status !== 'ACTIVE') return 'waiting';
  if (timeLeft <= 0) return 'settling';
  if (timeLeft <= 15000) return 'twice';
  if (timeLeft <= 30000) return 'once';
  return 'open';
};
