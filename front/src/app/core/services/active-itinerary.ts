import { Service, inject, signal } from '@angular/core';
import { StorageService } from './storage';

export const ACTIVE_ITINERARY_KEY = 'turipat.activeItineraryId';

/**
 * Ruta activa del dispositivo (RF-01): el id de la última ruta abierta o creada, guardado en
 * `localStorage`. La pestaña «Ruta» la abre sin necesidad de pasar por «Mis rutas».
 */
@Service()
export class ActiveItineraryService {
  private readonly storage = inject(StorageService);
  private readonly _id = signal<string | null>(this.storage.get(ACTIVE_ITINERARY_KEY));

  readonly id = this._id.asReadonly();

  set(id: string): void {
    this.storage.set(ACTIVE_ITINERARY_KEY, id);
    this._id.set(id);
  }

  clear(): void {
    this.storage.remove(ACTIVE_ITINERARY_KEY);
    this._id.set(null);
  }
}
