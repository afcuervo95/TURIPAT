/** Pasos de «Primeros pasos» (M03), en el orden del mockup. */
export type OnboardingStepId = 'account' | 'profile' | 'story' | 'qr' | 'promotion';

export interface OnboardingStep {
  id: OnboardingStepId;
  label: string;
  done: boolean;
}

export interface Onboarding {
  completed: number;
  total: number;
  steps: OnboardingStep[];
}

/** Visitas de un día. `date` es un día de negocio «AAAA-MM-DD»; `weekday` va de 1 (lunes) a 7 (domingo). */
export interface DailyVisits {
  date: string;
  weekday: number;
  visits: number;
}

export interface DashboardSummary {
  /** Check-ins válidos de los últimos 7 días. */
  visits: number;
  couponsRedeemed: number;
  /** Porcentaje entero de cupones redimidos sobre las visitas. */
  redemptionRate: number;
  activePromotions: number;
  promotionsAtLimitToday: number;
  ratingAverage: number;
  ratingCount: number;
}

/**
 * Resumen del comercio (M03) tal como lo manda `GET /merchant/dashboard`. Todo es anónimo y
 * consolidado: nunca trae datos de turistas (RF-21).
 */
export interface MerchantDashboard {
  business: {
    name: string;
    /** `null` mientras el comercio no registre su local en «Mi negocio». */
    placeId: string | null;
  };
  /** Día de negocio actual «AAAA-MM-DD»; es el último de `visitsByDay`. */
  today: string;
  summary: DashboardSummary;
  /** Siete días, el más antiguo primero. */
  visitsByDay: DailyVisits[];
  onboarding: Onboarding;
}

/** Tarjeta de cifra ya lista para pintar. */
export interface StatCardView {
  label: string;
  value: string;
  hint: string;
}
