/**
 * Local-timezone calendar date utilities.
 * Never uses toISOString().slice(0, 10) to avoid UTC day shifting (e.g. Bolivia GMT-4).
 */

const SHORT_DAYS_ES = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const SHORT_MONTHS_ES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

function pad2(n: number): string {
  return String(Math.floor(n)).padStart(2, '0');
}

export function getLocalDateString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = pad2(date.getMonth() + 1);
  const day = pad2(date.getDate());
  return `${year}-${month}-${day}`;
}

export function parseLocalDate(dateStr: string): Date {
  const parts = dateStr.split('-').map((p) => Number(p));
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0, 0, 0);
  }
  return new Date(parts[0], parts[1] - 1, parts[2], 12, 0, 0, 0);
}

export function addDays(dateStr: string, deltaDays: number): string {
  const d = parseLocalDate(dateStr);
  d.setDate(d.getDate() + deltaDays);
  return getLocalDateString(d);
}

export function diffDays(fromDateStr: string, toDateStr: string): number {
  const a = parseLocalDate(fromDateStr);
  const b = parseLocalDate(toDateStr);
  const msPerDay = 86_400_000;
  return Math.round((b.getTime() - a.getTime()) / msPerDay);
}

export function formatShortLabel(dateStr: string): string {
  const d = parseLocalDate(dateStr);
  return `${SHORT_DAYS_ES[d.getDay()]} ${d.getDate()}`;
}

export function formatHumanDate(dateStr: string, todayStr: string = getLocalDateString()): string {
  const d = parseLocalDate(dateStr);
  const dayName = SHORT_DAYS_ES[d.getDay()];
  const monthName = SHORT_MONTHS_ES[d.getMonth()];
  const base = `${dayName} ${d.getDate()} ${monthName}`;
  const diff = diffDays(dateStr, todayStr);
  if (diff === 0) return `Hoy · ${base}`;
  if (diff === 1) return `Ayer · ${base}`;
  if (diff === -1) return `Mañana · ${base}`;
  return base;
}

export function getGreetingByHour(hour: number = new Date().getHours()): string {
  if (hour < 12) return 'Buenos días';
  if (hour < 19) return 'Buenas tardes';
  return 'Buenas noches';
}

export function inferMealSlotByHour(hour: number = new Date().getHours()): 'breakfast' | 'lunch' | 'dinner' | 'snack' {
  if (hour >= 5 && hour < 11) return 'breakfast';
  if (hour >= 11 && hour < 16) return 'lunch';
  if (hour >= 19 || hour < 5) return 'dinner';
  return 'snack';
}
