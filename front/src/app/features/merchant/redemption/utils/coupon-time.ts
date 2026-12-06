import { formatTime12h } from '@shared/utils/time';

const DAY_MS = 24 * 60 * 60 * 1000;

const sameDay = (a: Date, b: Date): boolean => a.toDateString() === b.toDateString();

/** Fecha corta: «31 oct 2026» (como en el mockup 29/30/39). */
export function formatDate(iso: string): string {
  const date = new Date(iso);
  return date
    .toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' })
    .replace(/\./g, '');
}

/** Instante relativo: «Hoy 11:42 a. m.», «Ayer 5:40 p. m.» o la fecha («31 oct 2026»). */
export function formatMoment(iso: string): string {
  const date = new Date(iso);
  const time = formatTime12h(
    `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`,
  );
  if (sameDay(date, new Date())) return `Hoy ${time}`;
  if (sameDay(date, new Date(Date.now() - DAY_MS))) return `Ayer ${time}`;
  return formatDate(iso);
}

/** Estado del cupón como lo ve el cajero (mockup 29/30/39). */
export function couponStatusLabel(status: string): string {
  switch (status) {
    case 'issued':
      return 'Sin redimir';
    case 'redeemed':
      return 'Redimido';
    case 'expired':
      return 'Vencido';
    default:
      return 'Anulado';
  }
}
