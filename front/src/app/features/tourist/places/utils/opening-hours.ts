import { OpeningDay, OpeningException, OpeningSlot } from '@core/models/place.model';
import { formatTime12h, parseTime } from '@shared/utils/time';

/** Estado de apertura del lugar en un instante: es la etiqueta de la ficha (mockup 10 · T07). */
export interface OpeningState {
  /** `true` si alguna franja del día contiene el instante consultado. */
  readonly open: boolean;
  /** Texto para mostrar: «Abierto hasta las 6:00 p. m.», «Cerrado · abre a las 9:00 a. m.» o «Cerrado hoy». */
  readonly label: string;
}

/** Días abreviados en el orden del horario semanal (1 = lunes … 7 = domingo). */
const DAY_NAMES = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'] as const;

/** `Date` → día de la semana ISO (1 = lunes … 7 = domingo). */
function weekdayOf(date: Date): number {
  return ((date.getDay() + 6) % 7) + 1;
}

/** `Date` → fecha local «AAAA-MM-DD», la clave de las excepciones del horario. */
function dateKeyOf(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/**
 * Franjas de apertura de una fecha: si hay excepción para ese día, ella manda (cierra el lugar
 * o cambia sus franjas); si no, manda el horario semanal.
 */
export function slotsFor(
  openingHours: readonly OpeningDay[],
  exceptions: readonly OpeningException[],
  date: Date,
): readonly OpeningSlot[] {
  const exception = exceptions.find((item) => item.date === dateKeyOf(date));
  if (exception) {
    return exception.closed ? [] : exception.slots ?? [];
  }
  return openingHours.find((day) => day.weekday === weekdayOf(date))?.slots ?? [];
}

/** «Abierto hasta las 6:00 p. m.» (mockup 10): el estado del lugar en el instante dado. */
export function openingStatus(
  openingHours: readonly OpeningDay[],
  exceptions: readonly OpeningException[],
  now: Date = new Date(),
): OpeningState {
  const minutes = now.getHours() * 60 + now.getMinutes();
  const slots = slotsFor(openingHours, exceptions, now);

  const current = slots.find((slot) => {
    const opens = parseTime(slot.opensAt);
    const closes = parseTime(slot.closesAt);
    return opens !== null && closes !== null && opens <= minutes && minutes < closes;
  });
  if (current) {
    return { open: true, label: `Abierto hasta las ${formatTime12h(current.closesAt)}` };
  }

  const next = slots.find((slot) => (parseTime(slot.opensAt) ?? Number.MAX_SAFE_INTEGER) > minutes);
  return next
    ? { open: false, label: `Cerrado · abre a las ${formatTime12h(next.opensAt)}` }
    : { open: false, label: 'Cerrado hoy' };
}

/** «9:00 a. m. a 6:00 p. m.»: las franjas de un día en texto. */
function slotsLabel(slots: readonly OpeningSlot[]): string {
  return slots.length
    ? slots.map((slot) => `${formatTime12h(slot.opensAt)} a ${formatTime12h(slot.closesAt)}`).join(', ')
    : 'Cerrado';
}

/** «Lun a sáb» / «Lun y mar» / «Dom»: el tramo de días con el mismo horario. */
function dayRangeLabel(first: number, last: number): string {
  const firstDay = DAY_NAMES[first - 1];
  if (first === last) {
    return firstDay;
  }
  // El día final va en minúscula dentro del tramo, como en el mockup («Lun a sáb»).
  const lastDay = DAY_NAMES[last - 1];
  const tail = lastDay.charAt(0).toLowerCase() + lastDay.slice(1);
  return last - first === 1 ? `${firstDay} y ${tail}` : `${firstDay} a ${tail}`;
}

/**
 * Horario semanal del lugar en líneas (mockup 10 · «Lun a sáb · 9:00 a. m. a 6:00 p. m.»):
 * agrupa los días consecutivos con el mismo horario. Las excepciones son de una fecha concreta
 * y no entran aquí.
 */
export function formatWeekHours(openingHours: readonly OpeningDay[]): readonly string[] {
  const labels = Array.from({ length: 7 }, (_, index) => {
    const weekday = index + 1;
    return slotsLabel(openingHours.find((day) => day.weekday === weekday)?.slots ?? []);
  });

  const lines: string[] = [];
  for (let end = 1; end <= 7; end += 1) {
    const start = end;
    while (end < 7 && labels[end] === labels[start - 1]) {
      end += 1;
    }
    lines.push(`${dayRangeLabel(start, end)} · ${labels[start - 1]}`);
  }
  return lines;
}
