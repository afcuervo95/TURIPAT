import { Service, inject } from '@angular/core';
import { StorageService } from './storage';

export const ANONYMOUS_ID_KEY = 'turipat.anonymousId';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Identificador del dispositivo para el modo visitante (RF-01): un UUID que se crea una sola vez y
 * se guarda en `localStorage`. El back lo recibe en `X-Anonymous-Id` y con él separa las rutas de
 * cada dispositivo sin pedir datos personales. Si no se puede guardar, dura lo que dure la pestaña.
 */
@Service()
export class AnonymousIdService {
  private readonly storage = inject(StorageService);
  private current: string | null = null;

  get(): string {
    if (this.current) return this.current;
    const stored = this.storage.get(ANONYMOUS_ID_KEY);
    if (stored && UUID.test(stored)) {
      this.current = stored;
      return stored;
    }
    const created = crypto.randomUUID();
    this.storage.set(ANONYMOUS_ID_KEY, created);
    this.current = created;
    return created;
  }
}
