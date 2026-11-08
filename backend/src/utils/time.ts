export const now = () => Date.now();
export const iso = (ms: number | null | undefined) => (ms == null ? null : new Date(ms).toISOString());

/**
 * Optional weekly schedule stored in store_settings.opening_hours:
 *   { "mon": [["10:00","02:00"]], "tue": [...], ... }
 * A range whose close is <= open runs past midnight into the next day.
 * Missing day / empty list = closed that day. null schedule = not enforced.
 */
export type OpeningHours = Partial<Record<DayKey, [string, string][]>>;
type DayKey = 'sun' | 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat';
const DAYS: DayKey[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

function toMinutes(hhmm: string): number {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(hhmm);
  if (!m) throw new Error(`Invalid time ${hhmm}`);
  return Number(m[1]) * 60 + Number(m[2]);
}

export function validateOpeningHours(value: unknown): OpeningHours {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new Error('opening_hours must be an object');
  const out: OpeningHours = {};
  for (const [day, ranges] of Object.entries(value)) {
    if (!DAYS.includes(day as DayKey)) throw new Error(`Unknown day ${day}`);
    if (!Array.isArray(ranges)) throw new Error(`opening_hours.${day} must be an array`);
    out[day as DayKey] = ranges.map((r) => {
      if (!Array.isArray(r) || r.length !== 2) throw new Error('Each range must be ["HH:MM","HH:MM"]');
      toMinutes(r[0]);
      toMinutes(r[1]);
      return [r[0], r[1]] as [string, string];
    });
  }
  return out;
}

function localParts(ms: number, timeZone: string): { day: number; minutes: number } {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
  const parts = Object.fromEntries(fmt.formatToParts(new Date(ms)).map((p) => [p.type, p.value]));
  const day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(parts.weekday);
  return { day, minutes: Number(parts.hour) * 60 + Number(parts.minute) };
}

export function isWithinOpeningHours(hours: OpeningHours | null, timeZone: string, ms: number): boolean {
  if (!hours) return true;
  const { day, minutes } = localParts(ms, timeZone);
  const today = hours[DAYS[day]] ?? [];
  const yesterday = hours[DAYS[(day + 6) % 7]] ?? [];
  for (const [o, c] of today) {
    const open = toMinutes(o);
    const close = toMinutes(c);
    if (close > open ? minutes >= open && minutes < close : minutes >= open) return true;
  }
  for (const [o, c] of yesterday) {
    const open = toMinutes(o);
    const close = toMinutes(c);
    if (close <= open && minutes < close) return true; // spill-over past midnight
  }
  return false;
}
