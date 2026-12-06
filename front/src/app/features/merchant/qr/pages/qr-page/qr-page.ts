import { Component, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Button } from '@shared/ui/button/button';
import { Notice } from '@shared/ui/notice/notice';
import { HowToSteps } from '../../components/how-to-steps/how-to-steps';
import { PosterPreview } from '../../components/poster-preview/poster-preview';
import { QrCard } from '../../components/qr-card/qr-card';
import { QrStore } from '../../services/qr.store';

/**
 * Módulo Código QR del panel del comercio (M05 · mockups 25 y 26): el QR único del local, su
 * descarga en PNG o como cartel PDF, y cómo usarlo. Los datos salen de `GET /merchant/place` y de
 * `/merchant/place/qr`.
 */
@Component({
  selector: 'app-qr-page',
  imports: [Button, Notice, RouterLink, QrCard, HowToSteps, PosterPreview],
  templateUrl: './qr-page.html',
})
export class QrPage implements OnInit {
  protected readonly store = inject(QrStore);

  ngOnInit(): void {
    this.store.load();
  }
}
