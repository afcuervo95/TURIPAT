import { Router } from 'express';
import { analyticsRouter } from './modules/analytics/analytics.routes';
import { authRouter } from './modules/auth/auth.routes';
import { catalogRouter } from './modules/catalog/catalog.routes';
import { couponsRouter } from './modules/coupons/coupons.routes';
import { exampleRouter } from './modules/example/example.routes';
import { healthRouter } from './modules/health/health.routes';
import { itinerariesRouter } from './modules/itineraries/itineraries.routes';
import { placesRouter } from './modules/places/places.routes';
import { promotionsRouter } from './modules/promotions/promotions.routes';

/** Registro central de routers de módulos. Cada módulo nuevo se monta aquí. */
export const apiRouter = Router();

apiRouter.use(healthRouter);
apiRouter.use(authRouter);
apiRouter.use(analyticsRouter);
apiRouter.use(catalogRouter);
apiRouter.use(couponsRouter);
apiRouter.use(placesRouter);
apiRouter.use(promotionsRouter);
apiRouter.use(itinerariesRouter);
apiRouter.use(exampleRouter);
