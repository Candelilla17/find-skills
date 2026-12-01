export function shortTime(ts: number): string {
  return new Date(ts).toLocaleTimeString('es-PA', { hour: '2-digit', minute: '2-digit' });
}

export function shortDate(ts: number): string {
  return new Date(ts).toLocaleDateString('es-PA', { day: '2-digit', month: 'short' });
}

export function relative(ts: number, now: number): string {
  const diff = Math.max(0, now - ts);
  const min = Math.floor(diff / 60_000);
  if (min < 1) return 'ahora';
  if (min < 60) return `hace ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `hace ${h} h`;
  return shortDate(ts);
}

export function initials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
}

export function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}
