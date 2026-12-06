import { DashboardSummary } from '../models/dashboard.model';
import { formatLongDate, formatRating, heroMessage, summaryCards } from './format';

const summary = (overrides: Partial<DashboardSummary> = {}): DashboardSummary => ({
  visits: 165,
  couponsRedeemed: 40,
  redemptionRate: 24,
  activePromotions: 2,
  promotionsAtLimitToday: 1,
  ratingAverage: 4.7,
  ratingCount: 38,
  ...overrides,
});

describe('formatLongDate', () => {
  it('escribe «Martes 20 de octubre» como el mockup', () => {
    expect(formatLongDate('2026-10-20')).toBe('Martes 20 de octubre');
  });

  it('no depende de la zona horaria del navegador', () => {
    expect(formatLongDate('2026-12-31')).toBe('Jueves 31 de diciembre');
  });
});

describe('formatRating', () => {
  it('usa coma decimal y un decimal', () => {
    expect(formatRating(4.7)).toBe('4,7');
    expect(formatRating(5)).toBe('5,0');
  });
});

describe('heroMessage', () => {
  it('con visitas repite la frase del mockup', () => {
    expect(heroMessage(true, 165)).toBe('Esta semana te visitaron 165 turistas. ¡Vas muy bien!');
  });

  it('con una sola visita usa el singular', () => {
    expect(heroMessage(true, 1)).toBe('Esta semana te visitó 1 turista. ¡Vas muy bien!');
  });

  it('sin visitas invita a dejar el QR a la vista', () => {
    expect(heroMessage(true, 0)).toContain('Todavía no hay visitas');
  });

  it('sin local invita a registrarlo en «Mi negocio»', () => {
    expect(heroMessage(false, 0)).toContain('«Mi negocio»');
  });
});

describe('summaryCards', () => {
  it('arma las cuatro tarjetas del mockup', () => {
    expect(summaryCards(summary())).toEqual([
      { label: 'Visitas (check-ins)', value: '165', hint: 'Últimos 7 días' },
      { label: 'Cupones redimidos', value: '40', hint: '24 % de las visitas' },
      { label: 'Promociones activas', value: '2', hint: '1 llega hoy al límite' },
      { label: 'Calificación', value: '4,7', hint: '38 calificaciones' },
    ]);
  });

  it('sin calificaciones muestra un guion y no un 0,0', () => {
    const [, , , rating] = summaryCards(summary({ ratingAverage: 0, ratingCount: 0 }));
    expect(rating).toEqual({ label: 'Calificación', value: '—', hint: 'Aún sin calificaciones' });
  });

  it('con una sola calificación usa el singular', () => {
    const [, , , rating] = summaryCards(summary({ ratingCount: 1 }));
    expect(rating!.hint).toBe('1 calificación');
  });

  it('con varias promociones al límite usa el plural', () => {
    const [, , promotions] = summaryCards(summary({ promotionsAtLimitToday: 2 }));
    expect(promotions!.hint).toBe('2 llegan hoy al límite');
  });

  it('describe las promociones cuando ninguna llega al límite o no hay ninguna', () => {
    expect(summaryCards(summary({ promotionsAtLimitToday: 0 }))[2]!.hint).toBe(
      'Ninguna llega al límite hoy',
    );
    expect(summaryCards(summary({ activePromotions: 0, promotionsAtLimitToday: 0 }))[2]!.hint).toBe(
      'Sin promociones activas',
    );
  });

  it('sin visitas no inventa un porcentaje de cupones', () => {
    const [, coupons] = summaryCards(summary({ visits: 0, couponsRedeemed: 0, redemptionRate: 0 }));
    expect(coupons!.hint).toBe('Últimos 7 días');
  });
});
