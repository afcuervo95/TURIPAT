/** Prefijo que se usa cuando el local no tiene categoría o su nombre no trae 3 letras. */
const FALLBACK_PREFIX = 'LOC';

/**
 * Prefijo de 3 letras a partir del nombre de la categoría: mayúsculas, sin tildes ni
 * símbolos («Cerámica» → «CER»). Si no alcanzan 3 letras, usa `LOC`.
 */
const codePrefix = (categoryName: string | null): string => {
  const letters = (categoryName ?? '')
    .normalize('NFD')
    .replace(/[^A-Za-z]/g, '')
    .toUpperCase();
  return letters.length >= 3 ? letters.slice(0, 3) : FALLBACK_PREFIX;
};

/**
 * «ID del local» que ve el comerciante en M05 (ej. `CER-0042`): prefijo de la categoría
 * más 4 dígitos derivados del id del lugar.
 *
 * Es un dato de presentación calculado, no se guarda: los 3 últimos bytes del ObjectId
 * (el contador) dan 4 dígitos estables. Con 10 000 combinaciones por prefijo puede repetirse
 * entre locales, por eso nunca se usa para buscar ni para identificar nada.
 */
export const buildPlaceShortCode = (placeId: string, categoryName: string | null): string => {
  const counter = Number.parseInt(placeId.slice(-6), 16);
  const digits = String(Number.isNaN(counter) ? 0 : counter % 10_000).padStart(4, '0');
  return `${codePrefix(categoryName)}-${digits}`;
};
