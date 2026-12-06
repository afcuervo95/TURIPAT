import { DashboardSummary, StatCardView } from '../models/dashboard.model';

const LOCALE = 'es-CO';
/** Abreviaturas de la gráfica, indexadas por `weekday - 1` (1 = lunes … 7 = domingo). */
export const WEEKDAY_SHORT = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'] as const;

const capitalize = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

/** «Martes 20 de octubre» a partir de un día de negocio «AAAA-MM-DD» (sin depender de la zona del navegador). */
export function formatLongDate(day: string): string {
  const parts = new Intl.DateTimeFormat(LOCALE, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  }).formatToParts(new Date(`${day}T12:00:00Z`));
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((candidate) => candidate.type === type)?.value ?? '';
  return `${capitalize(part('weekday'))} ${part('day')} de ${part('month')}`;
}

/** «4,7» (coma decimal, un decimal). */
export function formatRating(value: number): string {
  return value.toLocaleString(LOCALE, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

/** «1.250» (separador de miles de es-CO). */
export function formatCount(value: number): string {
  return value.toLocaleString(LOCALE);
}

const plural = (count: number, one: string, many: string): string =>
  `${formatCount(count)} ${count === 1 ? one : many}`;

/** Frase del hero según el estado del comercio. */
export function heroMessage(hasPlace: boolean, visits: number): string {
  if (!hasPlace) {
    return 'Registra tu local en «Mi negocio» para empezar a recibir visitas.';
  }
  if (visits === 0) {
    return 'Todavía no hay visitas esta semana. Deja tu código QR a la vista para recibirlas.';
  }
  return visits === 1
    ? 'Esta semana te visitó 1 turista. ¡Vas muy bien!'
    : `Esta semana te visitaron ${formatCount(visits)} turistas. ¡Vas muy bien!`;
}

/** Las cuatro tarjetas de cifras del Resumen (Visitas, Cupones, Promociones, Calificación). */
export function summaryCards(summary: DashboardSummary): StatCardView[] {
  const promotionsHint =
    summary.promotionsAtLimitToday > 0
      ? summary.promotionsAtLimitToday === 1
        ? '1 llega hoy al límite'
        : `${summary.promotionsAtLimitToday} llegan hoy al límite`
      : summary.activePromotions === 0
        ? 'Sin promociones activas'
        : 'Ninguna llega al límite hoy';

  return [
    { label: 'Visitas (check-ins)', value: formatCount(summary.visits), hint: 'Últimos 7 días' },
    {
      label: 'Cupones redimidos',
      value: formatCount(summary.couponsRedeemed),
      hint: summary.visits === 0 ? 'Últimos 7 días' : `${summary.redemptionRate} % de las visitas`,
    },
    {
      label: 'Promociones activas',
      value: formatCount(summary.activePromotions),
      hint: promotionsHint,
    },
    {
      label: 'Calificación',
      value: summary.ratingCount === 0 ? '—' : formatRating(summary.ratingAverage),
      hint:
        summary.ratingCount === 0
          ? 'Aún sin calificaciones'
          : plural(summary.ratingCount, 'calificación', 'calificaciones'),
    },
  ];
}
