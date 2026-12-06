import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { PlaceDetail, OpeningDay } from '@core/models/place.model';
import { PromotionBrief } from '@core/models/promotion.model';
import { PlacesApi } from '@core/services/places.api';
import { PromotionsApi } from '@core/services/promotions.api';
import { of, throwError } from 'rxjs';
import { PlaceDetailPage } from './place-detail-page';

/** Horario típico de los mockups: lunes a sábado de 9:00 a. m. a 6:00 p. m. */
const TYPICAL_HOURS: readonly OpeningDay[] = [
  { weekday: 1, slots: [{ opensAt: '09:00', closesAt: '18:00' }] },
  { weekday: 2, slots: [{ opensAt: '09:00', closesAt: '18:00' }] },
  { weekday: 3, slots: [{ opensAt: '09:00', closesAt: '18:00' }] },
  { weekday: 4, slots: [{ opensAt: '09:00', closesAt: '18:00' }] },
  { weekday: 5, slots: [{ opensAt: '09:00', closesAt: '18:00' }] },
  { weekday: 6, slots: [{ opensAt: '09:00', closesAt: '18:00' }] },
  { weekday: 7, slots: [] },
];

/** Los datos del mockup 10, tal como los entrega `GET /places/:id`. */
const detail: PlaceDetail = {
  id: 'taller-ceramica-la-ceiba',
  type: 'business',
  name: 'Taller de cerámica La Ceiba',
  categories: [{ id: 'cat-artesania', name: 'Artesanía' }],
  address: { line: 'Calle 20 #7-45', city: 'Pereira' },
  openingHours: TYPICAL_HOURS,
  exceptions: [],
  rating: { average: 4.7, total: 38 },
};

const promotion: PromotionBrief = {
  id: 'promo-artesanias',
  title: '10 % en artesanías',
  discountType: 'percentage',
  value: 10,
  expiresAt: '2026-12-31T12:00:00.000Z',
  limit: { perDay: null, total: null },
};

const placesApi = {
  detail: (id: string) =>
    id === detail.id ? of(detail) : throwError(() => new Error('Lugar no encontrado')),
};

const promotionsApi = {
  listByPlace: () => of<PromotionBrief[]>([promotion]),
};

/** Abre la ficha en `/place/:id` y espera a que lleguen los datos. */
async function openPlace(id: string): Promise<HTMLElement> {
  const harness = await RouterTestingHarness.create(`/place/${id}`);
  await harness.fixture.whenStable();
  harness.fixture.detectChanges();
  return harness.routeNativeElement!;
}

describe('PlaceDetailPage', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'place/:id', component: PlaceDetailPage }]),
        { provide: PlacesApi, useValue: placesApi },
        { provide: PromotionsApi, useValue: promotionsApi },
      ],
    }).compileComponents();
  });

  it('muestra la ficha del mockup 10 con los datos del back y su promoción', async () => {
    const text = (await openPlace(detail.id)).textContent as string;

    expect(text).toContain('Artesanía');
    expect(text).toContain('Taller de cerámica La Ceiba');
    expect(text).toContain('4,7');
    expect(text).toContain('38 calificaciones');
    expect(text).toContain('Calle 20 #7-45, Pereira');
    expect(text).toContain('Lun a sáb · 9:00 a. m. a 6:00 p. m.');
    expect(text).toContain('10 % en artesanías');
  });

  it('no ofrece «Obtener cupón» (el back aún no emite cupones)', async () => {
    const text = (await openPlace(detail.id)).textContent as string;

    expect(text).not.toContain('Obtener cupón');
  });

  it('«Cómo llegar» abre Google Maps a pie hacia la dirección del lugar', async () => {
    const root = await openPlace(detail.id);
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    const button = root.querySelector('button') as HTMLButtonElement;

    button.click();

    expect(open).toHaveBeenCalledWith(
      'https://www.google.com/maps/dir/?api=1&destination=Calle%2020%20%237-45%2C%20Pereira&travelmode=walking',
      '_blank',
    );
  });

  it('sin un lugar publicado muestra el aviso de error', async () => {
    const text = (await openPlace('no-existe')).textContent as string;

    expect(text).toContain('No encontramos este lugar');
  });
});
