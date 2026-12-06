/** Identificadores de los pasos de «Primeros pasos» (M03). El orden es el del mockup. */
export type OnboardingStepId = 'account' | 'profile' | 'story' | 'qr' | 'promotion';

export interface OnboardingStepDto {
  id: OnboardingStepId;
  label: string;
  done: boolean;
}

export interface DailyVisitsDto {
  /** Día de negocio "YYYY-MM-DD" (America/Bogota). */
  date: string;
  /** 1 = lunes … 7 = domingo. */
  weekday: number;
  visits: number;
}

/**
 * Panel de control del comercio (M03 · mockups 21, 22 y móvil). Todo es anónimo y
 * consolidado: jamás incluye datos de turistas (RF-21).
 */
export interface MerchantDashboardDto {
  business: {
    name: string;
    /** `null` mientras el comercio no registre su local en «Mi negocio». */
    placeId: string | null;
  };
  /** Día de negocio actual "YYYY-MM-DD" (America/Bogota); es el último de `visitsByDay`. */
  today: string;
  summary: {
    /** Check-ins válidos de los últimos 7 días. */
    visits: number;
    couponsRedeemed: number;
    /** Porcentaje entero de cupones redimidos sobre las visitas (0 si no hubo visitas). */
    redemptionRate: number;
    activePromotions: number;
    /** Promociones activas que ya llegaron a su límite diario o total. */
    promotionsAtLimitToday: number;
    ratingAverage: number;
    ratingCount: number;
  };
  /** Siete filas, la más antigua primero; los días sin visitas vienen con 0. */
  visitsByDay: DailyVisitsDto[];
  onboarding: {
    completed: number;
    total: number;
    steps: OnboardingStepDto[];
  };
}
