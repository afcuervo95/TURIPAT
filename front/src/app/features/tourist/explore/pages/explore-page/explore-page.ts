import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { PlaceListItem } from '@core/models/place.model';
import { GeolocationService } from '@core/services/geolocation';
import { PlacesApi } from '@core/services/places.api';
import { StorageService } from '@core/services/storage';
import { PlaceSummary } from '@shared/models/place-summary.model';
import { Button } from '@shared/ui/button/button';
import { PlaceCard } from '@shared/ui/place-card/place-card';
import { Sheet } from '@shared/ui/sheet/sheet';
import { formatDistance } from '@shared/utils/distance';
import { catchError, map, of, switchMap } from 'rxjs';
import { HomeHero } from '../../components/home-hero/home-hero';
import { LocationPermission } from '../../components/location-permission/location-permission';

/** Aviso bajo el título de lugares según el estado de la ubicación. */
type LocationNotice = 'activate' | 'denied' | 'retry' | 'unsupported' | null;

/** Estado de la lista de lugares de `GET /places`. */
type PlacesStatus = 'loading' | 'ready' | 'error';

interface PlacesState {
  readonly status: PlacesStatus;
  readonly items: readonly PlaceListItem[];
}

/** Clave en localStorage: el usuario eligió «Ahora no» y no volvemos a abrir la hoja sola. */
const LOCATION_DISMISSED_KEY = 'turipat.locationDismissed';

/** Cuántos lugares mostrar en «Cerca de ti». */
const NEARBY_LIMIT = 5;

/** El back no entrega categorías en la lista: solo el tipo del lugar. */
const TYPE_LABEL: Record<PlaceListItem['type'], string> = {
  heritage: 'Sitio patrimonial',
  business: 'Comercio local',
};

function toSummary(place: PlaceListItem): PlaceSummary {
  return {
    id: place.id,
    name: place.name,
    category: TYPE_LABEL[place.type],
    tone: place.type === 'heritage' ? 'brand' : 'sea',
    distanceLabel: place.distanceM === undefined ? null : formatDistance(place.distanceM),
  };
}

/**
 * Módulo «Explorar» del panel del turista (pestaña Explorar, `/explore`):
 * T01 Inicio modo visitante y T02 Permiso de ubicación.
 */
@Component({
  selector: 'app-explore-page',
  imports: [RouterLink, Button, PlaceCard, Sheet, HomeHero, LocationPermission],
  templateUrl: './explore-page.html',
  // En el panel del turista la página hace su propio scroll y no queda bajo la barra inferior.
  host: { class: 'block min-h-0 flex-1 overflow-y-auto' },
})
export class ExplorePage implements OnInit {
  private readonly geolocation = inject(GeolocationService);
  private readonly storage = inject(StorageService);
  private readonly placesApi = inject(PlacesApi);

  /** Sube cada vez que se pide «Reintentar» para repetir la consulta de lugares. */
  private readonly attempt = signal(0);

  /** El navegador ya tiene la ubicación bloqueada para este sitio. */
  private readonly permissionBlocked = signal(false);

  protected readonly showPermissionSheet = signal(false);
  protected readonly isLocating = this.geolocation.isLocating;
  protected readonly hasPosition = computed(() => this.geolocation.position() !== null);

  /**
   * Lugares de `GET /places`: sin ubicación en el orden del back; cuando llega la posición se vuelve
   * a consultar con `near` y el back los devuelve ordenados por cercanía y con su distancia.
   */
  private readonly placesState = toSignal(
    toObservable(
      computed(() => ({ near: this.geolocation.position(), attempt: this.attempt() })),
    ).pipe(
      switchMap(({ near }) =>
        this.placesApi.list({ near: near ?? undefined, limit: NEARBY_LIMIT }).pipe(
          map((page): PlacesState => ({ status: 'ready', items: page.items })),
          catchError(() => of<PlacesState>({ status: 'error', items: [] })),
        ),
      ),
    ),
    { initialValue: { status: 'loading', items: [] } as PlacesState },
  );

  protected readonly placesStatus = computed(() => this.placesState().status);
  protected readonly places = computed<readonly PlaceSummary[]>(() =>
    this.placesState().items.map(toSummary),
  );

  protected readonly notice = computed<LocationNotice>(() => {
    const status = this.geolocation.status();
    if (status === 'ready' || status === 'locating') return null;
    if (status === 'unsupported') return 'unsupported';
    if (status === 'denied' || this.permissionBlocked()) return 'denied';
    if (status === 'timeout' || status === 'unavailable') return 'retry';
    return 'activate';
  });

  async ngOnInit(): Promise<void> {
    // Ya la obtuvimos en esta sesión (p. ej. al volver desde otra pestaña).
    if (this.geolocation.position()) return;

    const permission = await this.geolocation.permission();
    if (permission === 'granted') {
      // Ya dio permiso antes: buscamos en segundo plano, sin volver a preguntar.
      void this.geolocation.locate();
    } else if (permission === 'denied') {
      this.permissionBlocked.set(true);
    } else if (!this.storage.getJson<boolean>(LOCATION_DISMISSED_KEY)) {
      this.showPermissionSheet.set(true);
    }
  }

  /** «Permitir ubicación»: cerramos la hoja de inmediato y buscamos sin bloquear la pantalla. */
  protected allowLocation(): void {
    this.showPermissionSheet.set(false);
    this.storage.remove(LOCATION_DISMISSED_KEY);
    void this.geolocation.locate();
  }

  protected dismissLocation(): void {
    this.showPermissionSheet.set(false);
    this.storage.setJson(LOCATION_DISMISSED_KEY, true);
  }

  /**
   * La hoja se cerró por su cuenta (Escape o toque en el fondo): cuenta como «Ahora no».
   * Si la cerramos nosotros (Permitir / Ahora no), el signal ya está en `false` y no se hace nada.
   */
  protected onPermissionSheetChange(open: boolean): void {
    if (!open && this.showPermissionSheet()) this.dismissLocation();
  }

  protected openPermissionSheet(): void {
    this.showPermissionSheet.set(true);
  }

  protected retryLocation(): void {
    void this.geolocation.locate();
  }

  protected retryPlaces(): void {
    this.attempt.update((value) => value + 1);
  }
}
