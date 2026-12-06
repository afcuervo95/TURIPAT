import { describe, expect, it } from 'vitest';
import { buildQrPosterPdf, QR_PNG_SIZE, renderQrPng } from './qr-render';

/** Cuenta las páginas del PDF: cada una declara `/Type /Page` (el árbol usa `/Pages`). */
const pageCount = (pdf: Buffer): number =>
  (pdf.toString('latin1').match(/\/Type \/Page(?!s)/g) ?? []).length;

describe('renderQrPng', () => {
  it('devuelve un PNG de 2000×2000 px', async () => {
    const png = await renderQrPng('http://localhost:3000/api/v1/q/token');

    expect(png.subarray(1, 4).toString('latin1')).toBe('PNG');
    expect(png.readUInt32BE(16)).toBe(QR_PNG_SIZE);
    expect(png.readUInt32BE(20)).toBe(QR_PNG_SIZE);
  });
});

describe('buildQrPosterPdf', () => {
  it('arma el cartel A4 en una sola página', async () => {
    const qr = await renderQrPng('http://localhost:3000/api/v1/q/token');

    const pdf = await buildQrPosterPdf(
      qr,
      'Taller de cerámica La Ceiba',
      'Calle 19 # 7-30',
      'Pereira',
    );

    expect(pdf.subarray(0, 4).toString('latin1')).toBe('%PDF');
    expect(pageCount(pdf)).toBe(1);
  });

  it('mantiene una sola página con un nombre y una dirección muy largos', async () => {
    const qr = await renderQrPng('http://localhost:3000/api/v1/q/token');
    const name = 'Asociación de artesanos y ceramistas del patrimonio cultural del Eje Cafetero';
    const line =
      'Carrera 100 con Calle 200, barrio Centro Histórico, edificio Patrimonio, local 301';

    const pdf = await buildQrPosterPdf(qr, name, line, 'Pereira, Risaralda');

    expect(pageCount(pdf)).toBe(1);
  });
});
