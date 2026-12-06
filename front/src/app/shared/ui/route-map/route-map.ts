import {
  AfterViewInit,
  Component,
  ElementRef,
  OnDestroy,
  PLATFORM_ID,
  ViewEncapsulation,
  effect,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import * as L from 'leaflet';

/** Parada que dibuja el mapa interactivo (TP-107). */
export interface RouteMapStop {
  readonly id: string;
  readonly name: string;
  readonly lat: number;
  readonly lng: number;
  /** Lugar tranquilo (pin turquesa). */
  readonly quiet: boolean;
}

/** Estilo visual del mapa; el turista puede cambiarlo con el selector. */
export type MapStyle = 'claro' | 'calles';

/**
 * Tiles de Esri Light Gray Canvas («claro», de bajo color) y OpenStreetMap
 * estándar («calles», el de colores). El turista los cambia con el selector
 * del mapa; ninguno necesita API key.
 */
const TILE_STYLES: Readonly<Record<MapStyle, { url: string; attribution: string }>> = {
  claro: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}',
    attribution:
      'Tiles &copy; Esri &mdash; Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community',
  },
  calles: {
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  },
};

/** Motor de rutas a pie de OpenStreetMap (perfil caminata). */
const OSRM_FOOT_URL = 'https://routing.openstreetmap.de/routed-foot/route/v1/foot/';
/** Si el motor de rutas no responde a tiempo, queda la línea recta. */
const OSRM_TIMEOUT_MS = 6000;
/** Cada cuántos metros se dibuja una flecha de sentido sobre la ruta. */
const ARROW_SPACING_M = 60;

const EARTH_RADIUS_M = 6371000;

/** Distancia aproximada en metros entre dos coordenadas [lat, lng]. */
function distanceMeters(a: readonly [number, number], b: readonly [number, number]): number {
  const dLat = ((b[0] - a[0]) * Math.PI) / 180;
  const dLng = ((b[1] - a[1]) * Math.PI) / 180;
  const lat = ((a[0] + b[0]) / 2) * (Math.PI / 180);
  return EARTH_RADIUS_M * Math.hypot(dLat, dLng * Math.cos(lat));
}

/** Rumbo en grados de a hacia b (0 = norte, sentido horario). */
function bearingDegrees(a: readonly [number, number], b: readonly [number, number]): number {
  const dLng = ((b[1] - a[1]) * Math.PI) / 180;
  const lat1 = (a[0] * Math.PI) / 180;
  const lat2 = (b[0] * Math.PI) / 180;
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return (Math.atan2(y, x) * 180) / Math.PI;
}

/**
 * Mapa interactivo de la ruta con Leaflet + CARTO Positron sobre datos de
 * OpenStreetMap (TP-107 · Mockup 08).
 * Paradas numeradas (turquesa = lugar tranquilo), ruta naranja con línea
 * punteada animada, flechas turquesa con el sentido de marcha y aviso
 * «Mapa necesita internet» si los tiles no cargan.
 * La ruta se calcula a pie por las calles con OSRM; si el servicio no
 * responde, se dibuja una línea recta entre paradas como respaldo.
 * Si cambia el orden de las paradas (RF-07), la ruta y los pines se
 * redibujan al instante; el encuadre inicial no se mueve.
 */
@Component({
  selector: 'app-route-map',
  templateUrl: './route-map.html',
  styleUrl: './route-map.css',
  encapsulation: ViewEncapsulation.None,
  host: {
    class: 'relative block h-full w-full',
  },
})
export class RouteMap implements AfterViewInit, OnDestroy {
  /** Paradas en orden de visita. */
  readonly stops = input.required<readonly RouteMapStop[]>();

  /** Texto accesible del mapa. */
  readonly ariaLabel = input('Mapa con la ruta y las paradas');

  /** Estilo visual del mapa (el turista elige con el selector). */
  protected readonly mapStyle = signal<MapStyle>('claro');

  /** Los tiles no cargaron (sin conexión). */
  protected readonly tilesFailed = signal(false);

  private readonly mapEl = viewChild.required<ElementRef<HTMLDivElement>>('mapEl');
  private readonly platformId = inject(PLATFORM_ID);
  private map?: L.Map;
  private tileLayer?: L.TileLayer;
  private routeLayer?: L.LayerGroup;
  private resizeObserver?: ResizeObserver;
  /** Ignora respuestas de OSRM de un orden de paradas ya superado. */
  private renderCount = 0;

  /** Redibuja ruta y pines cuando cambia el orden de las paradas (RF-07). */
  private readonly stopsEffect = effect(() => {
    const stops = this.stops();
    if (this.map) {
      this.renderRoute(stops, false);
    }
  });

  ngAfterViewInit(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }
    this.initMap();
    this.renderRoute(this.stops(), true);

    // Si el contenedor cambia de tamaño (responsive o al redimensionar la
    // ventana), Leaflet debe recalcular su vista o los tiles quedan mal ubicados.
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.map?.invalidateSize());
      this.resizeObserver.observe(this.mapEl().nativeElement);
    }
  }

  ngOnDestroy(): void {
    this.resizeObserver?.disconnect();
    this.map?.remove();
  }

  private initMap(): void {
    const map = L.map(this.mapEl().nativeElement, { scrollWheelZoom: false });
    this.map = map;

    this.applyTiles(this.mapStyle());
    this.routeLayer = L.layerGroup().addTo(map);
  }

  /** Cambia el estilo del mapa entre «claro» y «calles». */
  protected setMapStyle(style: MapStyle): void {
    this.mapStyle.set(style);
    this.applyTiles(style);
  }

  /** Carga los tiles del estilo elegido y vigila que sí carguen. */
  private applyTiles(style: MapStyle): void {
    const map = this.map;
    if (!map) {
      return;
    }
    if (this.tileLayer) {
      map.removeLayer(this.tileLayer);
    }
    this.tilesFailed.set(false);
    const tiles = TILE_STYLES[style];
    this.tileLayer = L.tileLayer(tiles.url, { attribution: tiles.attribution, maxZoom: 20 })
      .on('tileerror', () => this.tilesFailed.set(true))
      .addTo(map);
  }

  /**
   * Dibuja la ruta y las paradas en el orden recibido. `fit` encuadra el mapa
   * (solo la primera vez: al reordenar se respeta el encuadre del turista).
   */
  private renderRoute(stops: readonly RouteMapStop[], fit: boolean): void {
    const layer = this.routeLayer;
    if (!layer) {
      return;
    }
    this.renderCount++;
    const render = this.renderCount;
    layer.clearLayers();

    const path = stops.map((stop): [number, number] => [stop.lat, stop.lng]);

    // Ruta naranja + línea punteada animada (tokens del sistema de diseño).
    // Arranca como línea recta entre paradas (respaldo) y, si OSRM responde,
    // se reemplaza por el trazado real por las calles.
    const routeLine = L.polyline(path, {
      color: '#f97316',
      weight: 5,
      lineCap: 'round',
      lineJoin: 'round',
    }).addTo(layer);
    const dashLine = L.polyline(path, {
      color: '#ffffff',
      weight: 2,
      opacity: 0.85,
      dashArray: '4 8',
      className: 'a-dash',
    }).addTo(layer);

    // Flechas de sentido: marcan hacia dónde se va cuando la ruta se cruza.
    const arrows = L.layerGroup().addTo(layer);
    this.drawArrows(arrows, path);

    void this.fetchStreetPath(stops).then((streetPath) => {
      if (streetPath.length > 1 && render === this.renderCount) {
        routeLine.setLatLngs(streetPath);
        dashLine.setLatLngs(streetPath);
        arrows.clearLayers();
        this.drawArrows(arrows, streetPath);
      }
    });

    stops.forEach((stop, index) => {
      L.marker([stop.lat, stop.lng], {
        title: stop.name,
        alt: stop.name,
        icon: L.divIcon({
          className: 'tpt-map-pin' + (stop.quiet ? ' tpt-map-pin--quiet' : ''),
          html: `<span>${index + 1}</span>`,
          iconSize: [30, 30],
          iconAnchor: [15, 15],
        }),
      }).addTo(layer);
    });

    if (fit) {
      this.map?.fitBounds(L.latLngBounds(path), { padding: [36, 36], maxZoom: 16 });
    }
  }

  /**
   * Dibuja flechas turquesa (#0F6E6E) a lo largo de la ruta para marcar el
   * sentido de marcha (útil cuando la ruta se cruza o dobla sobre sí misma).
   */
  private drawArrows(layer: L.LayerGroup, path: ReadonlyArray<readonly [number, number]>): void {
    if (path.length < 2) {
      return;
    }
    let walked = 0;
    let next = ARROW_SPACING_M * 0.75;
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1];
      const b = path[i];
      const segment = distanceMeters(a, b);
      if (segment === 0) {
        continue;
      }
      const bearing = bearingDegrees(a, b);
      while (walked + segment >= next) {
        const t = (next - walked) / segment;
        const lat = a[0] + (b[0] - a[0]) * t;
        const lng = a[1] + (b[1] - a[1]) * t;
        L.marker([lat, lng], {
          interactive: false,
          keyboard: false,
          icon: L.divIcon({
            className: 'tpt-map-arrow',
            html: `<svg viewBox="0 0 24 24" style="transform: rotate(${Math.round(bearing)}deg)"><path d="M4 14 L12 6 L20 14" /></svg>`,
            iconSize: [18, 18],
            iconAnchor: [9, 9],
          }),
        }).addTo(layer);
        next += ARROW_SPACING_M;
      }
      walked += segment;
    }
  }

  /**
   * Pide a OSRM la ruta a pie que pasa por las calles entre las paradas.
   * Devuelve la geometría como pares [lat, lng], o [] si el servicio no
   * responde (en ese caso se conserva la línea recta de respaldo).
   */
  private async fetchStreetPath(stops: readonly RouteMapStop[]): Promise<[number, number][]> {
    const coordinates = stops.map((stop) => `${stop.lng},${stop.lat}`).join(';');
    const url = `${OSRM_FOOT_URL}${coordinates}?overview=full&geometries=geojson`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), OSRM_TIMEOUT_MS);
    try {
      const response = await fetch(url, { signal: controller.signal });
      if (!response.ok) {
        return [];
      }
      const data = (await response.json()) as {
        routes?: ReadonlyArray<{
          geometry?: { coordinates?: ReadonlyArray<readonly [number, number]> };
        }>;
      };
      const points = data.routes?.[0]?.geometry?.coordinates ?? [];
      // OSRM devuelve [lng, lat]…; Leaflet espera [lat, lng].
      return points.map(([lng, lat]) => [lat, lng]);
    } catch {
      return [];
    } finally {
      clearTimeout(timer);
    }
  }
}
