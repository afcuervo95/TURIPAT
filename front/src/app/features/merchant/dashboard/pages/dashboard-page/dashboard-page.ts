import { Component, OnInit, computed, inject } from '@angular/core';
import { Button } from '@shared/ui/button/button';
import { Notice } from '@shared/ui/notice/notice';
import { DashboardHero } from '../../components/dashboard-hero/dashboard-hero';
import { OnboardingChecklist } from '../../components/onboarding-checklist/onboarding-checklist';
import { StatCard } from '../../components/stat-card/stat-card';
import { VisitsChart } from '../../components/visits-chart/visits-chart';
import { DashboardStore } from '../../services/dashboard.store';
import { summaryCards } from '../../utils/format';

/**
 * Módulo Resumen del panel del comercio (M03 · mockups 21, 22 y móvil): saludo, cifras de los
 * últimos 7 días, visitas por día y «Primeros pasos». Los datos salen de `GET /merchant/dashboard`.
 */
@Component({
  selector: 'app-dashboard-page',
  imports: [Button, Notice, DashboardHero, StatCard, VisitsChart, OnboardingChecklist],
  templateUrl: './dashboard-page.html',
})
export class DashboardPage implements OnInit {
  protected readonly store = inject(DashboardStore);

  protected readonly cards = computed(() => {
    const data = this.store.data();
    return data ? summaryCards(data.summary) : [];
  });

  ngOnInit(): void {
    this.store.load();
  }
}
