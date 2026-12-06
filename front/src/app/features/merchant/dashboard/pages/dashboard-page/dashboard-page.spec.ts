import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ApiError } from '@core/models/api.model';
import { MerchantDashboard } from '../../models/dashboard.model';
import { DashboardStore } from '../../services/dashboard.store';
import { DashboardPage } from './dashboard-page';

const dashboard: MerchantDashboard = {
  business: { name: 'La Ceiba', placeId: 'p1' },
  today: '2026-10-20',
  summary: {
    visits: 165,
    couponsRedeemed: 40,
    redemptionRate: 24,
    activePromotions: 2,
    promotionsAtLimitToday: 1,
    ratingAverage: 4.7,
    ratingCount: 38,
  },
  visitsByDay: [14, 18, 12, 22, 31, 40, 28].map((visits, index) => ({
    date: `2026-10-${14 + index}`,
    weekday: index + 2 > 7 ? 1 : index + 2,
    visits,
  })),
  onboarding: {
    completed: 2,
    total: 5,
    steps: [
      { id: 'account', label: 'Crear tu cuenta', done: true },
      { id: 'profile', label: 'Completar tu perfil', done: true },
      { id: 'story', label: 'Escribir la historia de tu local', done: false },
      { id: 'qr', label: 'Imprimir tu código QR', done: false },
      { id: 'promotion', label: 'Publicar otra promoción', done: false },
    ],
  },
};

describe('DashboardPage', () => {
  const data = signal<MerchantDashboard | null>(null);
  const loading = signal(false);
  const error = signal<ApiError | null>(null);
  const load = vi.fn();

  const render = async () => {
    TestBed.configureTestingModule({
      providers: [{ provide: DashboardStore, useValue: { data, loading, error, load } }],
    });
    const fixture = TestBed.createComponent(DashboardPage);
    await fixture.whenStable();
    return { fixture, root: fixture.nativeElement as HTMLElement };
  };

  beforeEach(() => {
    data.set(null);
    loading.set(false);
    error.set(null);
    load.mockReset();
  });

  it('pide el resumen al abrir la página', async () => {
    await render();

    expect(load).toHaveBeenCalledTimes(1);
  });

  it('con datos muestra el saludo, las 4 cifras, la gráfica y los primeros pasos', async () => {
    data.set(dashboard);
    const { root } = await render();

    expect(root.querySelector('h1')?.textContent).toBe('Hola, La Ceiba');
    const cards = [...root.querySelectorAll('app-stat-card')].map((card) =>
      card.textContent!.replace(/\s+/g, ' ').trim(),
    );
    expect(cards).toEqual([
      'Visitas (check-ins) 165 Últimos 7 días',
      'Cupones redimidos 40 24 % de las visitas',
      'Promociones activas 2 1 llega hoy al límite',
      'Calificación 4,7 38 calificaciones',
    ]);
    expect(root.querySelector('app-visits-chart')).not.toBeNull();
    expect(root.querySelector('app-onboarding-checklist')).not.toBeNull();
    expect(root.querySelector('[aria-busy]')?.getAttribute('aria-busy')).toBe('false');
  });

  it('mientras carga por primera vez muestra un esqueleto y lo anuncia', async () => {
    loading.set(true);
    const { root } = await render();

    expect(root.querySelector('[role="status"]')?.textContent).toContain('Cargando tu resumen');
    expect(root.querySelector('app-dashboard-hero')).toBeNull();
    expect(root.querySelector('[aria-busy]')?.getAttribute('aria-busy')).toBe('true');
  });

  it('si el back falla muestra el error y «Reintentar» vuelve a pedir el resumen', async () => {
    error.set({ status: 0, code: 'OFFLINE', message: 'No hay conexión.', fieldErrors: {} });
    const { root } = await render();

    expect(root.querySelector('[role="alert"]')?.textContent).toContain('No hay conexión.');
    load.mockClear();
    root.querySelector<HTMLButtonElement>('button')!.click();

    expect(load).toHaveBeenCalledTimes(1);
  });

  it('un comercio sin local ve el hero que lo invita a registrarlo y todo en cero', async () => {
    data.set({
      ...dashboard,
      business: { name: 'Panadería Nueva', placeId: null },
      summary: {
        ...dashboard.summary,
        visits: 0,
        couponsRedeemed: 0,
        redemptionRate: 0,
        activePromotions: 0,
        promotionsAtLimitToday: 0,
        ratingAverage: 0,
        ratingCount: 0,
      },
      visitsByDay: dashboard.visitsByDay.map((day) => ({ ...day, visits: 0 })),
    });
    const { root } = await render();

    expect(root.textContent).toContain('«Mi negocio»');
    expect(root.textContent).toContain('Aún sin calificaciones');
    expect(root.textContent).toContain('Aún no hay visitas en los últimos 7 días.');
  });
});
