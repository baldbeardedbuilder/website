export function chicagoToday(now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit'
  }).formatToParts(now);
  const get = (type: string) => parts.find((part) => part.type === type)?.value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}

export function chicagoTime(timestamp: string): string {
  const date = new Date(timestamp);
  if (Number.isNaN(date.valueOf())) return '';
  return date.toLocaleTimeString('en-US', {
    timeZone: 'America/Chicago',
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'short'
  });
}

export function isCalendarDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000-')) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}

export function validateUpdate(input: unknown, today = chicagoToday()): string | null {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return 'Send a JSON object.';
  const value = input as Record<string, unknown>;
  const keys = Object.keys(value);
  if (keys.some((key) => !['date', 'prayer_completed', 'steps', 'weight_lbs'].includes(key))) return 'Unknown field.';
  if (!isCalendarDate(value.date) || value.date > today) return 'Date must be a valid non-future date.';
  if (!keys.some((key) => key !== 'date')) return 'Include at least one metric.';
  if ('prayer_completed' in value && value.prayer_completed !== null && typeof value.prayer_completed !== 'boolean') return 'Prayer must be true, false, or null.';
  if ('steps' in value && value.steps !== null && (!Number.isInteger(value.steps) || (value.steps as number) < 0 || (value.steps as number) > 2147483647)) return 'Steps must be a nonnegative integer or null.';
  if ('weight_lbs' in value && value.weight_lbs !== null && (typeof value.weight_lbs !== 'number' || !Number.isFinite(value.weight_lbs) || value.weight_lbs <= 0)) return 'Weight must be positive or null.';
  return null;
}
