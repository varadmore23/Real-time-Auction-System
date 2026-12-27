import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';

dayjs.extend(relativeTime);

const whole = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
const exact = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** ₹1,24,500 (paise only when there are any) */
export const money = (amount) => {
  const value = Number(amount) || 0;
  return `₹${Number.isInteger(value) ? whole.format(value) : exact.format(value)}`;
};
export const count = (value) => whole.format(value || 0);
export const plural = (n, one, many = `${one}s`) => `${count(n)} ${n === 1 ? one : many}`;

export const dateTime = (value) => (value ? dayjs(value).format('D MMM YYYY, h:mm a') : '');
export const timeOf = (value) => dayjs(value).format('h:mm:ss a');
export const ago = (value) => (value ? dayjs(value).fromNow() : '');

/** Time left as a person would say it: 2d 4h, 3h 12m, 4:32 */
export const duration = (ms) => {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (days) return `${days}d ${hours}h`;
  if (hours) return `${hours}h ${String(minutes).padStart(2, '0')}m`;
  return `${minutes}:${String(seconds % 60).padStart(2, '0')}`;
};
