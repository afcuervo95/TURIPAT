import { DOCUMENT } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { PlaceDetail } from '@core/models/place.model';
import { PromotionBrief } from '@core/models/promotion.model';
import { PlacesApi } from '@core/services/places.api';
import { PromotionsApi } from '@core/services/promotions.api';
import { ActionBar } from '@shared/ui/action-bar/action-bar';
import { Badge } from '@shared/ui/badge/badge';
import { Button } from '@shared/ui/button/button';
import { Icon } from '@shared/ui/icon/icon';
import { Illustration, IllustrationKind } from '@shared/ui/illustration/illustration';
import { Notice } from '@shared/ui/notice/notice';
import { Sun } from '@shared/ui/sun/sun';
import { catchError, map, of, startWith, switchMap } from 'rxjs';
import { PromoCard } from '../../components/promo-card/promo-card';
import { OpeningState, formatWeekHours, openingStatus } from '../../utils/opening-hours';
import { walkingDirectionsUrl } from '../../utils/walking-directions';

/** Estado de la ficha (`GET /places/:id`): cargando, lista o inexistente. */
type PlaceState =
  | { readonly status: 'loading' }
  | { readonly status: 'error' }
  | { readonly status: 'ready'; readonly place: PlaceDetail };

/** «4,7» (mockup 10): la nota con coma decimal, como se escribe en Colombia. */
const RATING_FORMATTER = new Intl.NumberFormat('es-CO', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

/**
 * T07 · Ficha del lugar (mockup 10) de un lugar publicado (`/place/:id`), abierta al tocar un
 * lugar de «Cerca de ti» en Explorar. Muestra los datos de `GET /places/:id` y las promociones
 * vigentes de `GET /promotions?placeId=`; «Cómo llegar» abre Google Maps a pie hacia la dirección.
 * El back aún no trae fotos ni descripción: no se muestran como si existieran.
 */
@Component({
  selector: 'app-place-detail-page',
  imports: [RouterLink, ActionBar, Badge, Button, Icon, Illustration, Notice, Sun, PromoCard],
  templateUrl: './place-detail-page.html',
  // En el panel del turista la página hace su propio scroll y no queda bajo la barra inferior.
  host: { class: 'block min-h-0 flex-1 overflow-y-auto' },
})
export class PlaceDetailPage {
  private readonly placesApi = inject(PlacesApi);
  private readonly promotionsApi = inject(PromotionsApi);
  private readonly route = inject(ActivatedRoute);
  private readonly document = inject(DOCUMENT);

  protected readonly state = toSignal(
    this.route.paramMap.pipe(
      switchMap((params) =>
        this.placesApi.detail(params.get('id') ?? '').pipe(
          map((place): PlaceState => ({ status: 'ready', place })),
          catchError(() => of<PlaceState>({ status: 'error' })),
        ),
      ),
      startWith<PlaceState>({ status: 'loading' }),
    ),
    { initialValue: { status: 'loading' } as PlaceState },
  );

  /** Las promociones son un complemento: si fallan, la ficha se muestra igual y sin promociones. */
  protected readonly promotions = toSignal(
    this.route.paramMap.pipe(
      switchMap((params) =>
        this.promotionsApi
          .listByPlace(params.get('id') ?? '')
          .pipe(catchError(() => of<PromotionBrief[]>([]))),
      ),
    ),
    { initialValue: [] },
  );

  protected readonly place = computed(() => {
    const state = this.state();
    return state.status === 'ready' ? state.place : null;
  });

  protected readonly opening = computed<OpeningState | null>(() => {
    const place = this.place();
    return place ? openingStatus(place.openingHours, place.exceptions) : null;
  });

  protected readonly weekHours = computed<readonly string[]>(() => {
    const place = this.place();
    return place ? formatWeekHours(place.openingHours) : [];
  });

  /** La ilustración del hero sigue el tipo del lugar (mockup 10). */
  protected readonly illustration = computed<IllustrationKind>(() =>
    this.place()?.type === 'business' ? 'coffee' : 'temple',
  );

  protected readonly rating = computed(() => {
    const rating = this.place()?.rating;
    if (!rating || rating.total === 0) {
      return null;
    }
    return {
      average: RATING_FORMATTER.format(rating.average),
      count: `${rating.total} ${rating.total === 1 ? 'calificación' : 'calificaciones'}`,
    };
  });

  /**
   * «Cómo llegar» (RF-11): abre Google Maps a pie hacia la dirección del lugar. Sigue la misma
   * lógica que el botón de la vista de ruta (itinerary-page.navigate()): la pestaña se abre dentro
   * del gesto del usuario. Como la ficha no está en una ruta, el destino es la dirección, que sí
   * trae `GET /places/:id`.
   */
  protected navigate(): void {
    const place = this.place();
    if (!place) {
      return;
    }
    const destination = `${place.address.line}, ${place.address.city}`;
    this.document.defaultView?.open(walkingDirectionsUrl(destination), '_blank');
  }
}
