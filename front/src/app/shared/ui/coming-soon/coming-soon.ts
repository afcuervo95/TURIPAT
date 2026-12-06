import { Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';

/** Marcador temporal para secciones que aún no se han construido. */
@Component({
  selector: 'app-coming-soon',
  imports: [RouterLink],
  templateUrl: './coming-soon.html',
  // En el panel del turista la página hace su propio scroll y no queda bajo la barra inferior.
  host: { class: 'block min-h-0 flex-1 overflow-y-auto' },
})
export class ComingSoon {
  /** Nombre de la sección; llega desde `data.heading` de la ruta. */
  protected readonly heading: string =
    inject(ActivatedRoute).snapshot.data['heading'] ?? 'Próximamente';
}
