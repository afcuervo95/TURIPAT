const BUSINESS_TIME_ZONE = 'America/Bogota';

/** Devuelve el día calendario actual de negocio en la zona horaria oficial del proyecto. */
export const getTodayInBogota = (instant = new Date()): string => {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: BUSINESS_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(instant);
  const value = (type: Intl.DateTimeFormatPartTypes): string =>
    parts.find((part) => part.type === type)?.value ?? '';

  return `${value('year')}-${value('month')}-${value('day')}`;
};
