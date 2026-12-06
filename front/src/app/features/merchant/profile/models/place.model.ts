/**
 * Tipos del perfil del negocio (M04 · Mockups 23/24/36) sobre los DTOs de `TURIPAT-BACK`
 * (`GET/PATCH /merchant/place`, `GET /categories?appliesTo=business`).
 */

export interface PlaceAddress {
  line: string;
  city: string;
  state?: string;
  country?: string;
  reference?: string;
}

export interface PlacePhoto {
  url: string;
  alt?: string;
  sortOrder?: number;
  credit?: string;
}

export interface OpeningSlot {
  opensAt: string;
  closesAt: string;
}

export interface OpeningDay {
  weekday: number;
  slots?: OpeningSlot[];
}

export interface BusinessPlaceDto {
  id: string;
  type: 'business';
  name: string;
  shortDescription: string;
  culturalDescription: string | null;
  address: PlaceAddress;
  location: { latitude: number; longitude: number };
  categoryIds: string[];
  photos: PlacePhoto[];
  openingHours: OpeningDay[];
  exceptions?: unknown[];
  averageVisitMinutes: number;
  contact?: { phone?: string; whatsapp?: string; website?: string } | null;
  status: string;
}

/** Body parcial de `PATCH /merchant/place` (sin fotos ni estado). */
export interface UpdateBusinessPlaceDto {
  name?: string;
  culturalDescription?: string;
  address?: PlaceAddress;
  location?: { latitude: number; longitude: number };
  categoryIds?: string[];
  openingHours?: OpeningDay[];
  averageVisitMinutes?: number;
}

export interface CategoryDto {
  id: string;
  code: string;
  name: string;
  description: string | null;
  icon: string | null;
  appliesTo: string[];
  sortOrder: number;
  active: boolean;
}

/** Estado editable de la pantalla: lo que se ve en los campos del formulario. */
export interface ProfileModel {
  name: string;
  /** «Calle 20 #7-45, Pereira» (línea, ciudad). */
  address: string;
  /** «Lun a sáb · 9:00 a. m. a 6:00 p. m.». */
  schedule: string;
  /** «40» (minutos). */
  visitMinutes: string;
  /** La historia del local (máx. 600). */
  story: string;
  /** «4,8133» (coma decimal, como en los mockups). */
  latitude: string;
  /** «-75,6961». */
  longitude: string;
}

// ── Horario ──────────────────────────────────────────────────────────────────

const DAY_LABELS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

const DAY_ALIASES: Record<string, number> = {
  lun: 1, mar: 2, mié: 3, mie: 3, jue: 4, vie: 5, sáb: 6, sab: 6, dom: 7,
};

const stripAccents = (text: string): string =>
  text.normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/** «09:00» → «9:00 a. m.» */
export const formatClock = (hhmm: string): string => {
  const [hours, minutes] = hhmm.split(':').map(Number);
  const suffix = hours < 12 ? 'a. m.' : 'p. m.';
  const h12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${h12}:${String(minutes).padStart(2, '0')} ${suffix}`;
};

/** «6:00 p. m.» → «18:00»; null si no se entiende. */
export const parseClock = (text: string): string | null => {
  const match = text
    .trim()
    .match(/^(\d{1,2})(?::(\d{2}))?\s*(a\.?\s*m\.?|p\.?\s*m\.?)$/i);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2] ?? '0');
  const isPm = stripAccents(match[3]).toLowerCase().startsWith('p');
  if (hours > 12 || hours < 1 || minutes > 59) return null;
  const h24 = isPm ? (hours % 12) + 12 : hours % 12;
  return `${String(h24).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
};

const formatDays = (weekdays: number[]): string => {
  const days = [...weekdays].sort((a, b) => a - b);
  if (days.length === 7) return 'Todos los días';
  const contiguous = days.every((day, i) => i === 0 || day === days[i - 1] + 1);
  if (contiguous && days.length > 1) {
    // «Lun a sáb»: el día final va en minúscula, como en los mockups.
    return `${DAY_LABELS[days[0] - 1]} a ${DAY_LABELS[days[days.length - 1] - 1].toLowerCase()}`;
  }
  return days.map((day) => DAY_LABELS[day - 1]).join(', ');
};

/** `{ weekday, slots }[]` → «Lun a sáb · 9:00 a. m. a 6:00 p. m.». */
export const formatSchedule = (openingHours: OpeningDay[]): string => {
  if (!openingHours?.length) return '';
  const weekdays = openingHours.map((day) => day.weekday);
  const slot = openingHours.find((day) => day.slots?.length)?.slots?.[0];
  const days = formatDays(weekdays);
  return slot ? `${days} · ${formatClock(slot.opensAt)} a ${formatClock(slot.closesAt)}` : days;
};

/** Texto del campo «Horario» → `{ weekday, slots }[]`; null si no se entiende. */
export const parseSchedule = (text: string): OpeningDay[] | null => {
  const [daysPart, timePart = ''] = text.split('·').map((part) => part.trim());
  const times = timePart.match(
    /(\d{1,2}(?::\d{2})?\s*[ap]\.?\s*m\.?)\s*a\s*(\d{1,2}(?::\d{2})?\s*[ap]\.?\s*m\.?)/i,
  );
  if (!times) return null;
  const opensAt = parseClock(times[1]);
  const closesAt = parseClock(times[2]);
  if (!opensAt || !closesAt || opensAt >= closesAt) return null;

  const daysText = stripAccents(daysPart.toLowerCase());
  let weekdays: number[] = [];
  if (daysText.startsWith('todos')) {
    weekdays = [1, 2, 3, 4, 5, 6, 7];
  } else {
    const range = daysText.match(/^([a-z]{3})\s*a\s*([a-z]{3})$/);
    const list = daysText.split(/[,y]/).map((name) => DAY_ALIASES[name.trim()]);
    if (range && DAY_ALIASES[range[1]] && DAY_ALIASES[range[2]]) {
      const from = DAY_ALIASES[range[1]];
      const to = DAY_ALIASES[range[2]];
      weekdays = Array.from({ length: to - from + 1 }, (_, i) => from + i);
    } else if (list.length && list.every((day) => day)) {
      weekdays = [...new Set(list)];
    }
  }
  if (!weekdays.length) return null;
  return weekdays
    .sort((a, b) => a - b)
    .map((weekday) => ({ weekday, slots: [{ opensAt, closesAt }] }));
};

// ── Dirección y coordenadas ──────────────────────────────────────────────────

/** `{ line, city }` → «Calle 20 #7-45, Pereira». */
export const formatAddress = (address: PlaceAddress): string =>
  address?.city ? `${address.line}, ${address.city}` : (address?.line ?? '');

/** «Calle 20 #7-45, Pereira» → `{ line, city }` (la ciudad va después de la última coma). */
export const parseAddress = (text: string, fallbackCity = 'Pereira'): PlaceAddress => {
  const clean = text.trim();
  const cut = clean.lastIndexOf(',');
  if (cut > 0) {
    const line = clean.slice(0, cut).trim();
    const city = clean.slice(cut + 1).trim();
    if (line && city) return { line, city };
  }
  return { line: clean, city: fallbackCity };
};

/** 4.8133 → «4,8133» (coma decimal, como en los mockups). */
export const formatLatLng = (value: number): string => String(value).replace('.', ',');

/** «4,8133» → 4.8133; null si no es un número. */
export const parseLatLng = (text: string): number | null => {
  const value = Number(text.trim().replace(',', '.'));
  return Number.isFinite(value) ? value : null;
};
