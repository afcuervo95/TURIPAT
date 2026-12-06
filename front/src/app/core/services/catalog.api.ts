import { HttpClient } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { API_URL } from '../config/api.config';
import { ApiResponse } from '../models/api.model';
import { CatalogCategory } from '../models/catalog.model';

/** HTTP puro del catálogo público (`/api/v1/categories`). Sin estado; no necesita sesión. */
@Service()
export class CatalogApi {
  private readonly http = inject(HttpClient);
  private readonly base = `${inject(API_URL)}/categories`;

  /** Categorías activas, en orden de aparición. */
  categories(): Observable<CatalogCategory[]> {
    return this.http
      .get<ApiResponse<CatalogCategory[]>>(this.base)
      .pipe(map((response) => response.data));
  }
}
