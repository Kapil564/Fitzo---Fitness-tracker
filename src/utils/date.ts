/**
 * Local-day date helpers.
 *
 * All "date keys" are 'YYYY-MM-DD' strings in the DEVICE'S LOCAL timezone.
 * Never use toISOString() for day keys: it converts to UTC and can shift the day.
 * Arithmetic is done on Date objects constructed at local noon, so DST
 * transitions (23h / 25h days) never move a date across a day boundary.
 */

const DATE_KEY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

/** 'YYYY-MM-DD' for the given date (default: now) in the device's local timezone. */
export function toLocalDateKey(d: Date = new Date()): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

/** True when `s` is a real calendar date in 'YYYY-MM-DD' form (rejects e.g. 2023-02-29). */
export function isValidDateKey(s: string): boolean {
  if (typeof s !== 'string') return false;
  const m = DATE_KEY_RE.exec(s);
  if (!m) return false;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const day = Number(m[3]);
  if (mo < 1 || mo > 12 || day < 1) return false;
  const d = new Date(y, mo - 1, day, 12);
  return d.getFullYear() === y && d.getMonth() === mo - 1 && d.getDate() === day;
}

/** Parses a date key into a Date at local noon. Throws on an invalid key. */
export function fromLocalDateKey(key: string): Date {
  if (!isValidDateKey(key)) {
    throw new Error(`Invalid date key: "${key}" (expected YYYY-MM-DD)`);
  }
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0, 0);
}

/** Adds `n` local days (may be negative) to a date key. */
export function addDays(key: string, n: number): string {
  const d = fromLocalDateKey(key);
  d.setDate(d.getDate() + n);
  return toLocalDateKey(d);
}

/** Whole local days from `a` to `b` (b - a). Positive when b is after a. DST-safe. */
export function daysBetween(a: string, b: string): number {
  const da = fromLocalDateKey(a);
  const db = fromLocalDateKey(b);
  return Math.round((db.getTime() - da.getTime()) / MS_PER_DAY);
}

/** The last `n` date keys ending at `endKey` (default: today), oldest first, inclusive. */
export function lastNDays(n: number, endKey: string = toLocalDateKey()): string[] {
  const count = Math.max(0, Math.floor(n));
  const out: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    out.push(addDays(endKey, -i));
  }
  return out;
}

/** Current timestamp as an ISO string (UTC) for created_at / updated_at columns. */
export function nowIso(): string {
  return new Date().toISOString();
}
