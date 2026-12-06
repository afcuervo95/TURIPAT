import { z } from 'zod';

/** Hora de reloj 24 h "HH:mm". */
export const clockTimeSchema = z
  .string()
  .regex(/^([01][0-9]|2[0-3]):[0-5][0-9]$/, 'Hora inválida (HH:mm)');

/** Día de negocio "YYYY-MM-DD" (America/Bogota). */
export const businessDateSchema = z
  .string()
  .regex(/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/, 'Fecha inválida (YYYY-MM-DD)');

/** Coordenadas del cliente; el servicio las guarda como GeoJSON [lng, lat]. */
export const latLngSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
});

/** "HH:mm" → minutos desde medianoche. */
export const toMinutes = (time: string): number => {
  const [hours = 0, minutes = 0] = time.split(':').map(Number);
  return hours * 60 + minutes;
};

/** Minutos desde medianoche → "HH:mm" (se limita a 23:59). */
export const fromMinutes = (total: number): string => {
  const clamped = Math.min(Math.max(Math.round(total), 0), 24 * 60 - 1);
  return `${String(Math.floor(clamped / 60)).padStart(2, '0')}:${String(clamped % 60).padStart(2, '0')}`;
};
