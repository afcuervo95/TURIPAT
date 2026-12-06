/**
 * Local del comercio para la pantalla del código QR (M05 · `GET /api/v1/merchant/place`). El back
 * devuelve más campos (horario, fotos, estado…); aquí solo va lo que usa esta pantalla.
 */
export interface MerchantQrPlace {
  id: string;
  name: string;
  /** «ID del local» que se muestra bajo el nombre (ej. `CER-0042`). Lo calcula el back. */
  shortCode: string;
  /** Token del QR; `null` solo en datos antiguos sin QR (todo negocio nuevo lo trae). */
  qr: { token: string; active: boolean } | null;
}
