const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

/** «HH:mm» → minutos desde la medianoche, o `null` si el formato no es válido. */
export function parseTime(value: string): number | null {
  const match = TIME_PATTERN.exec(value);
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

/** Minutos entre dos horas «HH:mm» (negativo si `end` es anterior). `null` si alguna no es válida. */
export function minutesBetween(start: string, end: string): number | null {
  const from = parseTime(start);
  const to = parseTime(end);
  return from === null || to === null ? null : to - from;
}

/** «16:00» → «4:00 p. m.» (formato usado en Colombia). */
export function formatTime12h(value: string): string {
  const minutes = parseTime(value);
  if (minutes === null) return value;
  const hour = Math.floor(minutes / 60);
  const minute = minutes % 60;
  const period = hour < 12 ? 'a. m.' : 'p. m.';
  return `${hour % 12 || 12}:${String(minute).padStart(2, '0')} ${period}`;
}

/** 220 → «3 h 40 min»; 45 → «45 min»; 360 → «6 h». */
export function formatDuration(totalMinutes: number): string {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = Math.round(totalMinutes % 60);
  if (hours === 0) return `${minutes} min`;
  return minutes === 0 ? `${hours} h` : `${hours} h ${minutes} min`;
}
