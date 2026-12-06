/** Formato de imagen que el módulo acepta, detectado por su firma binaria. */
export type ImageFormat = 'jpg' | 'png' | 'webp';

const matchesAt = (buffer: Buffer, offset: number, bytes: readonly number[]): boolean =>
  bytes.every((byte, index) => buffer[offset + index] === byte);

/**
 * Reconoce una imagen real por sus "magic bytes", sin fiarse de la extensión ni del
 * `Content-Type` (ambos los decide el cliente).
 *
 * - JPEG: `FF D8 FF`
 * - PNG:  `89 50 4E 47`
 * - WEBP: `RIFF .... WEBP` (bytes 0-3 "RIFF" y 8-11 "WEBP")
 *
 * Devuelve `null` para cualquier otra cosa, incluido un archivo de texto renombrado a
 * `.jpg`: así no entra contenido que un navegador no sabría renderizar.
 */
export const detectImageFormat = (buffer: Buffer): ImageFormat | null => {
  if (buffer.length >= 3 && matchesAt(buffer, 0, [0xff, 0xd8, 0xff])) {
    return 'jpg';
  }
  if (buffer.length >= 4 && matchesAt(buffer, 0, [0x89, 0x50, 0x4e, 0x47])) {
    return 'png';
  }
  if (
    buffer.length >= 12 &&
    matchesAt(buffer, 0, [0x52, 0x49, 0x46, 0x46]) &&
    matchesAt(buffer, 8, [0x57, 0x45, 0x42, 0x50])
  ) {
    return 'webp';
  }
  return null;
};
