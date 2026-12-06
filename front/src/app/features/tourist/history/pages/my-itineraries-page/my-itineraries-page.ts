import { Component, computed, inject } from '@angular/core';
import { Router } from '@angular/router';
import { AuthStore } from '@core/services/auth.store';
import { ItineraryCard } from '../../components/itinerary-card/itinerary-card';
import { toSavedItinerary } from '../../models/history.model';
import { HistoryStore } from '../../services/history.store';

/**
 * T12 · Mis itinerarios (Mockup 16, RF-04). La vista es del paquete 3; los datos vienen de la
 * capa del equipo (`HistoryStore` sobre el `ItineraryApi` de core, con id anónimo y mock por
 * `environment.useMocks`).
 */
@Component({
  selector: 'app-my-itineraries-page',
  imports: [ItineraryCard],
  templateUrl: './my-itineraries-page.html',
  host: {
    class: 'flex min-h-0 flex-1 flex-col',
  },
})
export class MyItinerariesPage {
  private readonly store = inject(HistoryStore);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthStore);

  protected readonly status = this.store.status;
  protected readonly loadError = this.store.loadError;
  protected readonly deleteError = this.store.deleteError;

  /** Tarjetas del historial en el formato del mockup 16. */
  protected readonly itineraries = computed(() => this.store.items().map(toSavedItinerary));

  /** De dónde salen las rutas: la cuenta con sesión o, sin ella, este dispositivo (RF-01). */
  protected readonly accountLine = computed(() => {
    const email = this.auth.account()?.email;
    return email ? `${email} · guardadas en tu cuenta` : 'Guardadas en este dispositivo';
  });

  constructor() {
    this.store.load();
  }

  /** Elimina la ruta del historial: la tarjeta desaparece al instante. */
  protected remove(id: string): void {
    this.store.remove(id);
  }

  /** «Cargar en el mapa» / «Seguir en el mapa»: abre la ruta en la pestaña Ruta (T05). */
  protected open(id: string): void {
    void this.router.navigate(['/route'], { queryParams: { id } });
  }

  /** Reintenta la carga tras un error de conexión. */
  protected retry(): void {
    this.store.load();
  }
}
