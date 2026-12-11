export const MINUTE = 60 * 1000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

/** "3d left", "5h left", "12m left", or "expired". */
export function formatRemaining(ms: number): string {
  if (ms <= 0) return 'expired';
  if (ms >= DAY) return `${Math.floor(ms / DAY)}d left`;
  if (ms >= HOUR) return `${Math.floor(ms / HOUR)}h left`;
  return `${Math.max(1, Math.floor(ms / MINUTE))}m left`;
}

/** Short relative age such as "just now", "5m ago", "3d ago". */
export function formatAgo(ms: number): string {
  if (ms < MINUTE) return 'just now';
  if (ms < HOUR) return `${Math.floor(ms / MINUTE)}m ago`;
  if (ms < DAY) return `${Math.floor(ms / HOUR)}h ago`;
  if (ms < 30 * DAY) return `${Math.floor(ms / DAY)}d ago`;
  if (ms < 365 * DAY) return `${Math.floor(ms / (30 * DAY))}mo ago`;
  return `${Math.floor(ms / (365 * DAY))}y ago`;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "Fri 12 Dec, 15:30" (time omitted when it is exactly 09:00, the default). */
export function formatWhen(date: Date): string {
  const d = `${WEEKDAYS[date.getDay()]} ${date.getDate()} ${MONTHS[date.getMonth()]}`;
  const hasTime = !(date.getHours() === 9 && date.getMinutes() === 0);
  if (!hasTime) return d;
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${d}, ${hh}:${mm}`;
}
