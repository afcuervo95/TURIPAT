import PDFDocument from 'pdfkit';
import { toBuffer } from 'qrcode';

/** Tamaño en píxeles del PNG del QR (S5: imagen grande de 2000×2000). */
export const QR_PNG_SIZE = 2000;

/**
 * PNG del código QR, exactamente de `QR_PNG_SIZE`×`QR_PNG_SIZE` px. `qrcode` respeta
 * `width` como ancho final de la imagen (el margen de silencio va dentro de ese ancho),
 * así el cartel y la descarga comparten la misma imagen nítida.
 */
export const renderQrPng = (content: string): Promise<Buffer> =>
  toBuffer(content, { width: QR_PNG_SIZE, margin: 4 });

// Paleta del sistema de diseño (mockup M05): turquesa, crema, tinta y sol.
const SEA_BRIGHT = '#2E9291';
const SEA = '#0F6E6E';
const CREAM = '#F4F2EE';
const INK = '#19130A';
const INK_SOFT = '#5B5348';
const LINE = '#E4DED5';
const SUN_LIGHT = '#F5B82E';
const SUN = '#F97316';

type Doc = InstanceType<typeof PDFDocument>;

/** Alto y ancho de la ilustración del mockup (viewBox 170×96). */
const ART_WIDTH = 170;
const ART_HEIGHT = 96;

/** Dibuja rutas SVG solo con trazo, con la opacidad dada. */
const strokePaths = (doc: Doc, paths: readonly string[], opacity = 1): void => {
  doc.save().strokeOpacity(opacity);
  for (const path of paths) {
    doc.path(path).stroke();
  }
  doc.restore();
};

/** Casa patrimonial del mockup (coordenadas 160×200, se escala a la ilustración). */
const drawHouse = (doc: Doc): void => {
  doc.save().translate(50, 16).scale(0.36);
  doc.lineWidth(3.61).lineJoin('round').lineCap('round').strokeColor(CREAM);

  strokePaths(doc, [
    'M0 200 V90 L80 50 L160 90 V200',
    'M58 64 V20 L80 0 L102 20 V64',
    'M80 0 V-14 M74 -8 H86',
    'M72 26 a8 8 0 0 1 16 0 V40 H72Z',
    'M18 160 V130 a9 9 0 0 1 18 0 V160Z',
    'M124 160 V130 a9 9 0 0 1 18 0 V160Z',
    'M-14 200 H174',
  ]);
  doc.circle(80, 84, 12).stroke();
  strokePaths(doc, ['M80 72 V96 M68 84 H92', 'M0 112 H160'], 0.5);

  // Puerta: relleno naranja al 90 % con el mismo trazo crema.
  doc.save().fillOpacity(0.9);
  doc.path('M62 200 V140 a18 18 0 0 1 36 0 V200').fillAndStroke(SUN, CREAM);
  doc.restore();

  doc.restore();
};

/** Palma de la derecha: tronco con marcas y seis hojas. */
const drawPalm = (doc: Doc): void => {
  doc.save().translate(140, 96).scale(0.42);
  doc.lineWidth(2.86).lineCap('round').strokeColor(CREAM);

  doc.path('M0 0 C2 -60 -2 -120 1 -180').stroke();
  const ticks = Array.from({ length: 11 }, (_, i) => `M-2 ${-15 * (i + 1)} H3`);
  strokePaths(doc, ticks, 0.5);
  strokePaths(doc, [
    'M1 -180 q-17 -16 -34 6',
    'M1 -180 q-13 -32 -26 -10',
    'M1 -180 q-4 -40 -8 -18',
    'M1 -180 q6 -40 12 -18',
    'M1 -180 q14 -30 28 -8',
    'M1 -180 q17 -14 34 8',
  ]);
  doc.restore();
};

/** Franja de rombos al pie de la ilustración. */
const drawDiamondStrip = (doc: Doc): void => {
  doc.save().translate(0, 86);
  doc.lineWidth(1).strokeColor(CREAM).strokeOpacity(0.45);
  doc.path(`M0 4 H${ART_WIDTH}`).stroke();
  for (let x = 8; x <= 152; x += 16) {
    const d = `M${x} 0 L${x + 4} 4 L${x} 8 L${x - 4} 4Z`;
    doc.path(d).fillAndStroke(SEA, CREAM);
  }
  doc.restore();
};

/**
 * Banner turquesa con la ilustración del patrimonio de Pereira (sol, casa, palma y rombos),
 * trazada igual que la miniatura del mockup M05. Ocupa todo el ancho de la página.
 */
const drawBanner = (doc: Doc): number => {
  const width = doc.page.width;
  const scale = width / ART_WIDTH;
  const height = ART_HEIGHT * scale;

  const background = doc.linearGradient(0, 0, width, height);
  background.stop(0, SEA_BRIGHT).stop(1, SEA);
  doc.rect(0, 0, width, height).fill(background);

  doc.save().scale(scale);

  const sun = doc.linearGradient(131, 15, 149, 33);
  sun.stop(0, SUN_LIGHT).stop(1, SUN);
  doc.circle(140, 24, 9).fill(sun);
  doc
    .save()
    .lineWidth(1)
    .strokeColor(CREAM)
    .strokeOpacity(0.55)
    .dash(3, { space: 5 })
    .circle(140, 24, 17)
    .stroke()
    .restore();

  drawHouse(doc);
  drawPalm(doc);
  drawDiamondStrip(doc);

  doc.restore();
  return height;
};

/**
 * Cartel imprimible A4 igual al del mockup M05: banner turquesa con la ilustración, la
 * frase «Escanea y suma tu visita», el QR lo bastante grande para escanear desde una hoja
 * impresa, el nombre del local, su dirección (`line`, `city`) y el pie «Turismo Patrimonial».
 */
export const buildQrPosterPdf = (
  qrBuffer: Buffer,
  name: string,
  addressLine: string,
  addressCity: string,
): Promise<Buffer> =>
  new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 0 });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const { width, height: pageHeight } = doc.page;
    const textWidth = width - 96;
    const textX = (width - textWidth) / 2;

    // 1. Banner con la ilustración.
    const bannerHeight = drawBanner(doc);

    // 2. Frase para invitar al turista.
    doc
      .fillColor(INK)
      .font('Helvetica-Bold')
      .fontSize(32)
      .text('Escanea y suma tu visita', textX, bannerHeight + 36, {
        width: textWidth,
        align: 'center',
      });

    // 3. QR (≈10 cm) en un marco. El PNG ya tiene la resolución para no pixelarse al imprimir.
    const qrSize = 280;
    const frame = 12;
    const qrX = (width - qrSize) / 2;
    const qrY = bannerHeight + 100;
    doc
      .roundedRect(qrX - frame, qrY - frame, qrSize + frame * 2, qrSize + frame * 2, 14)
      .lineWidth(1)
      .fillAndStroke('#FFFFFF', LINE);
    doc.image(qrBuffer, qrX, qrY, { width: qrSize, height: qrSize });

    // 4. Nombre y dirección del local.
    doc
      .fillColor(INK)
      .font('Helvetica-Bold')
      .fontSize(22)
      .text(name, textX, qrY + qrSize + frame + 22, { width: textWidth, align: 'center' });
    doc
      .fillColor(INK_SOFT)
      .font('Helvetica')
      .fontSize(13)
      .text(`${addressLine}, ${addressCity}`, textX, doc.y + 4, {
        width: textWidth,
        height: 34,
        align: 'center',
        ellipsis: true,
      });

    // 5. Pie.
    doc
      .fillColor(INK_SOFT)
      .font('Helvetica')
      .fontSize(11)
      .text('Turismo Patrimonial', textX, pageHeight - 40, {
        width: textWidth,
        align: 'center',
        lineBreak: false,
      });

    doc.end();
  });
