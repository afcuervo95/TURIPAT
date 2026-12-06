/**
 * Guarda un archivo en el dispositivo: crea un enlace `download` temporal, lo pulsa y lo quita.
 * El navegador decide la carpeta (en Android/iOS ofrece abrir o compartir el archivo).
 */
export const saveBlob = (blob: Blob, filename: string): void => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.hidden = true;
  document.body.append(link);
  link.click();
  link.remove();
  // Revocar de inmediato puede cortar la descarga en algunos navegadores.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
