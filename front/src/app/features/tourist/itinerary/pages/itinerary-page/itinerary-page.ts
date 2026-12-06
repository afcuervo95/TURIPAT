import { DOCUMENT } from '@angular/common';
import { Component, ElementRef, computed, inject, signal, viewChildren } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Icon } from '@shared/ui/icon/icon';
import { Notice } from '@shared/ui/notice/notice';
import { RouteMap } from '@shared/ui/route-map/route-map';
import { formatDistance } from '@shared/utils/format-distance';
import { formatDuration } from '@shared/utils/format-duration';
import { ReplaceSheet } from '../../components/replace-sheet/replace-sheet';
import { StopCard } from '../../components/stop-card/stop-card';
import { ItineraryStop } from '../../models/itinerary.model';
import { ItineraryStore } from '../../services/itinerary.store';

/**
 * T05 · Itinerario y mapa (Mockup 08) con la hoja T06 · Eliminar y reemplazar (Mockup 09).
 *
 * Abre la ruta de `?id=` (desde «Mis rutas» o al crearla) o, si no llega, la ruta activa del
 * dispositivo. Todo cambio se guarda en el back y la vista muestra lo que él devuelve:
 * reordenar (RF-07, nunca optimiza), «Optimizar ruta» (RF-08), quitar y reemplazar (RF-09/10)
 * y «Cómo llegar» con Google Maps (RF-11).
 */
@Component({
  selector: 'app-itinerary-page',
  imports: [Icon, Notice, RouteMap, RouterLink, StopCard, ReplaceSheet],
  templateUrl: './itinerary-page.html',
  host: {
    class: 'flex min-h-0 flex-1 flex-col',
    '(document:pointermove)': 'onDrag($event)',
    '(document:pointerup)': 'endDrag()',
  },
})
export class ItineraryPage {
  protected readonly store = inject(ItineraryStore);
  private readonly document = inject(DOCUMENT);

  protected readonly summary = this.store.summary;
  protected readonly stops = this.store.stops;
  protected readonly removal = this.store.removal;

  protected readonly summaryLine = computed(() => {
    const summary = this.summary();
    return summary
      ? `${formatDuration(summary.totalMinutes)} · ${formatDistance(summary.totalMeters)} · ${summary.stopCount} paradas`
      : '';
  });

  constructor() {
    inject(ActivatedRoute)
      .queryParamMap.pipe(takeUntilDestroyed())
      .subscribe((params) => this.store.open(params.get('id')));
  }

  // ── Quitar y reemplazar (T06) ─────────────────────────────────────────────

  protected onRemove(stop: ItineraryStop, index: number): void {
    this.store.askRemove(stop, index);
  }

  protected acceptReplacement(): void {
    this.store.acceptReplacement();
  }

  /** «No, dejar la ruta así» o cerrar la hoja: la parada se quita de verdad. */
  protected dismissSheet(): void {
    this.store.confirmRemoval();
  }

  // ── Optimizar y llegar (RF-08, RF-11) ──────────────────────────────────────

  protected optimize(): void {
    this.store.optimize();
  }

  /**
   * Abre Google Maps hacia la parada elegida. La pestaña se abre en el mismo gesto del usuario
   * (si se abriera al llegar la respuesta, el navegador la bloquearía) y luego recibe el enlace.
   */
  protected navigate(): void {
    const target = this.store.target();
    const request = target ? this.store.directions(target.id) : null;
    if (!target || !request) return;
    const tab = this.document.defaultView?.open('', '_blank') ?? null;
    request.subscribe({
      next: ({ links }) => {
        if (tab) {
          tab.location.href = links.googleMaps;
        } else {
          this.document.location.href = links.googleMaps;
        }
      },
      error: () => {
        tab?.close();
        this.store.showError('No pudimos abrir la navegación. Inténtalo de nuevo.');
      },
    });
  }

  protected select(stop: ItineraryStop): void {
    this.store.select(stop.id);
  }

  // ── Reordenar paradas (RF-07) ────────────────────────────────────────────

  /** Índice de la tarjeta que se está arrastrando (null = sin arrastre). */
  protected readonly dragIndex = signal<number | null>(null);

  /** Índice donde caería la tarjeta arrastrada. */
  protected readonly overIndex = signal<number | null>(null);

  private readonly stopItems = viewChildren<ElementRef<HTMLLIElement>>('stopItem');

  /** Empieza el arrastre de una tarjeta desde su asa (RF-07). */
  protected startDrag(index: number): void {
    this.dragIndex.set(index);
    this.overIndex.set(index);
  }

  /** Mientras se arrastra, marca la tarjeta sobre la que está el puntero. */
  protected onDrag(event: PointerEvent): void {
    const from = this.dragIndex();
    if (from === null) {
      return;
    }
    let over = from;
    this.stopItems().forEach((item, index) => {
      const rect = item.nativeElement.getBoundingClientRect();
      if (event.clientY >= rect.top && event.clientY <= rect.bottom) {
        over = index;
      }
    });
    this.overIndex.set(over);
  }

  /** Suelta la tarjeta y cambia el orden si cayó en otra posición (RF-07). */
  protected endDrag(): void {
    const from = this.dragIndex();
    const to = this.overIndex();
    if (from !== null && to !== null && from !== to) {
      this.moveTo(from, to);
    }
    this.dragIndex.set(null);
    this.overIndex.set(null);
  }

  /** Teclado: ↑/↓ en el asa mueve la parada una posición (RF-07). */
  protected moveStop(index: number, step: -1 | 1): void {
    const target = index + step;
    if (target < 0 || target >= this.stops().length) {
      return;
    }
    this.moveTo(index, target);
  }

  // ── Panel redimensionable (desktop) ──────────────────────────────────────

  /** Ancho del panel de paradas en px (desktop). Se redimensiona arrastrando el borde. */
  protected readonly panelWidth = signal(420);

  private resizing = false;
  private dragFromX = 0;
  private dragFromWidth = 0;

  /** Empieza el arrastre del borde entre el mapa y el panel (desktop). */
  protected startResize(event: PointerEvent): void {
    this.dragFromX = event.clientX;
    this.dragFromWidth = this.panelWidth();
    this.resizing = true;
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  }

  /** Arrastrar el borde a la izquierda agranda el panel; a la derecha, el mapa. */
  protected resize(event: PointerEvent): void {
    if (!this.resizing) {
      return;
    }
    this.setPanelWidth(event, this.dragFromWidth - (event.clientX - this.dragFromX));
  }

  protected endResize(event: PointerEvent): void {
    this.resizing = false;
    (event.currentTarget as HTMLElement).releasePointerCapture(event.pointerId);
  }

  /** Teclado: ← agranda el panel y → lo achica (accesibilidad del separador). */
  protected resizeWithKeyboard(event: KeyboardEvent): void {
    const step = event.key === 'ArrowLeft' ? 24 : event.key === 'ArrowRight' ? -24 : 0;
    if (step === 0) {
      return;
    }
    event.preventDefault();
    this.setPanelWidth(event, this.panelWidth() + step);
  }

  private setPanelWidth(event: Event, width: number): void {
    // Si el contenedor aún no está medido (p. ej. en los tests), usa 1200.
    const rootWidth = (event.currentTarget as HTMLElement).parentElement?.clientWidth || 1200;
    const max = rootWidth * 0.6;
    this.panelWidth.set(Math.round(Math.min(Math.max(width, 320), max)));
  }

  // ── Internos ─────────────────────────────────────────────────────────────

  private moveTo(from: number, to: number): void {
    const ids = this.stops().map((stop) => stop.id);
    const [moved] = ids.splice(from, 1);
    if (moved === undefined) return;
    ids.splice(to, 0, moved);
    this.store.reorder(ids);
  }
}
