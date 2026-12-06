/** Claves Redis del dominio de lugares, para no esparcir literales por los módulos. */

/** Entrada de caché que resuelve el token de un QR a la ficha pública (S3). */
export const qrRedirectCacheKey = (token: string): string => `turipat:qr:${token}`;

/** Contador de escaneos por IP del limitador de `/q/:token` (S5). */
export const qrScanRateLimitKey = (ip: string): string => `turipat:qr:scan:${ip}`;

/** TTL de la entrada de caché del QR, en segundos (S3). */
export const QR_REDIRECT_TTL_SECONDS = 300;
