/** Máximo del back y de la V3: 12 h por día (RF-05). */
export const MAX_WINDOW_MINUTES = 12 * 60;

/** Ventana por defecto del formulario (mockup T03). */
export const DEFAULT_WINDOW = { startTime: '09:00', endTime: '15:00' } as const;

const CLOCK = /^([01]\d|2[0-3]):[0-5]\d$/;

/** `HH:mm` → minutos desde medianoche; `null` si el texto no es una hora válida. */
export const toMinutes = (time: string): number | null => {
  if (!CLOCK.test(time)) return null;
  const [hours, minutes] = time.split(':').map(Number) as [number, number];
  return hours * 60 + minutes;
};

/** Duración de la ventana en minutos, o `null` si alguna hora no es válida. */
export const windowMinutes = (startTime: string, endTime: string): number | null => {
  const start = toMinutes(startTime);
  const end = toMinutes(endTime);
  return start === null || end === null ? null : end - start;
};

/** Mensaje para el turista si la ventana no sirve (mismas reglas del back); `null` si sirve. */
export const windowError = (startTime: string, endTime: string): string | null => {
  const minutes = windowMinutes(startTime, endTime);
  if (minutes === null) return 'Elige la hora de inicio y la de fin.';
  if (minutes <= 0) return 'La hora de fin debe ser después de la de inicio.';
  if (minutes > MAX_WINDOW_MINUTES) return 'El recorrido puede durar como máximo 12 horas.';
  return null;
};
