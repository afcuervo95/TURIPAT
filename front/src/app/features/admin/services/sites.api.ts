import { HttpClient } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { API_URL } from '@core/config/api.config';
import { ApiResponse, Page } from '@core/models/api.model';
import { HeritageSite, SitePhoto, Weekday } from '../models/admin.model';

interface Slot {
  opensAt: string;
  closesAt: string;
}

/** Sitio patrimonial como lo devuelve el back (`HeritageSiteDto`). */
interface SiteDto {
  id: string;
  name: string;
  shortDescription: string;
  culturalDescription: string | null;
  address: { line: string; city: string };
  location: { latitude: number; longitude: number };
  categoryIds: string[];
  photos: SitePhoto[];
  openingHours: { weekday: Weekday; slots: Slot[] }[];
  averageVisitMinutes: number;
  status: 'draft' | 'published' | 'paused' | 'archived';
}

const unwrap = <T>(response: ApiResponse<T>): T => response.data;

/** Coordenada del formulario («4,8137» o «4.8137») → número; `NaN` si no es válida. */
export const parseCoordinate = (value: string): number => {
  const normalized = value.trim().replace(',', '.');
  return /^-?\d+(\.\d+)?$/.test(normalized) ? Number(normalized) : Number.NaN;
};

/** Número → texto con coma decimal, como lo muestra el mockup. */
const formatCoordinate = (value: number): string => String(value).replace('.', ',');

export const toSite = (dto: SiteDto): HeritageSite => {
  // El formulario edita un tramo para los días abiertos: se toma el primer tramo como referencia.
  const openDays = dto.openingHours.filter((day) => day.slots.length > 0);
  const slot = openDays[0]?.slots[0];
  return {
    id: dto.id,
    name: dto.name,
    shortDescription: dto.shortDescription,
    description: dto.culturalDescription ?? '',
    addressLine: dto.address.line,
    city: dto.address.city,
    categoryIds: dto.categoryIds,
    visitMinutes: dto.averageVisitMinutes,
    openDays: openDays.map((day) => day.weekday),
    opensAt: slot?.opensAt ?? '08:00',
    closesAt: slot?.closesAt ?? '18:00',
    lat: formatCoordinate(dto.location.latitude),
    lng: formatCoordinate(dto.location.longitude),
    photos: [...(dto.photos ?? [])].sort((a, b) => a.sortOrder - b.sortOrder),
    published: dto.status === 'published',
  };
};

/** Formulario → cuerpo que valida el back (`createHeritageSiteSchema` / `updateHeritageSiteSchema`). */
export const toSiteBody = (site: HeritageSite) => ({
  name: site.name.trim(),
  shortDescription: site.shortDescription.trim(),
  culturalDescription: site.description.trim(),
  address: { line: site.addressLine.trim(), city: site.city.trim() },
  location: { latitude: parseCoordinate(site.lat), longitude: parseCoordinate(site.lng) },
  categoryIds: site.categoryIds,
  openingHours: [...site.openDays]
    .sort((a, b) => a - b)
    .map((weekday) => ({ weekday, slots: [{ opensAt: site.opensAt, closesAt: site.closesAt }] })),
  averageVisitMinutes: site.visitMinutes,
});

/** HTTP de los sitios patrimoniales del admin (`/admin/heritage-sites`). Sin estado. */
@Service()
export class SitesApi {
  private readonly http = inject(HttpClient);
  private readonly base = `${inject(API_URL)}/admin/heritage-sites`;

  /** Todos los sitios (incluye borradores y despublicados), hasta 50. */
  list(): Observable<HeritageSite[]> {
    return this.http
      .get<ApiResponse<Page<SiteDto>>>(this.base, { params: { limit: 50 } })
      .pipe(map((response) => unwrap(response).items.map(toSite)));
  }

  /** Alta en borrador: se publica aparte. */
  create(site: HeritageSite): Observable<HeritageSite> {
    return this.http
      .post<ApiResponse<SiteDto>>(this.base, toSiteBody(site))
      .pipe(map((response) => toSite(unwrap(response))));
  }

  update(id: string, site: HeritageSite): Observable<HeritageSite> {
    return this.http
      .patch<ApiResponse<SiteDto>>(this.url(id), toSiteBody(site))
      .pipe(map((response) => toSite(unwrap(response))));
  }

  publish(id: string): Observable<HeritageSite> {
    return this.http
      .post<ApiResponse<SiteDto>>(`${this.url(id)}/publish`, {})
      .pipe(map((response) => toSite(unwrap(response))));
  }

  unpublish(id: string): Observable<HeritageSite> {
    return this.http
      .post<ApiResponse<SiteDto>>(`${this.url(id)}/unpublish`, {})
      .pipe(map((response) => toSite(unwrap(response))));
  }

  /** Borrado lógico (#28): sale de la lista, de búsquedas y de rutas. 204 sin cuerpo. */
  remove(id: string): Observable<void> {
    return this.http.delete<void>(this.url(id));
  }

  /** Sube una foto (JPEG, PNG o WEBP de hasta 5 MB; máximo 8) en el campo `photo`. */
  uploadPhoto(id: string, file: File): Observable<HeritageSite> {
    const body = new FormData();
    body.append('photo', file);
    return this.http
      .post<ApiResponse<SiteDto>>(`${this.url(id)}/photos`, body)
      .pipe(map((response) => toSite(unwrap(response))));
  }

  removePhoto(id: string, url: string): Observable<HeritageSite> {
    return this.http
      .delete<ApiResponse<SiteDto>>(`${this.url(id)}/photos`, { body: { url } })
      .pipe(map((response) => toSite(unwrap(response))));
  }

  private url(id: string): string {
    return `${this.base}/${encodeURIComponent(id)}`;
  }
}
