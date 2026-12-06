import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import {
  ApplicationConfig,
  inject,
  isDevMode,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideServiceWorker } from '@angular/service-worker';
import { environment } from '@env/environment';
import { routes } from './app.routes';
import { anonymousIdInterceptor } from './core/interceptors/anonymous-id.interceptor';
import { authInterceptor } from './core/interceptors/auth.interceptor';
import { errorInterceptor } from './core/interceptors/error.interceptor';
import { MockAuthApi } from './core/mocks/mock-auth.api';
import { MockCatalogApi } from './core/mocks/mock-catalog.api';
import { MockItineraryApi } from './core/mocks/mock-itinerary.api';
import { MockPlacesApi } from './core/mocks/mock-places.api';
import { MockPromotionsApi } from './core/mocks/mock-promotions.api';
import { CatalogApi } from './core/services/catalog.api';
import { AuthApi } from './core/services/auth.api';
import { AuthStore } from './core/services/auth.store';
import { ItineraryApi } from './core/services/itinerary.api';
import { PlacesApi } from './core/services/places.api';
import { PromotionsApi } from './core/services/promotions.api';
import { MockDashboardApi } from './features/merchant/dashboard/mocks/mock-dashboard.api';
import { DashboardApi } from './features/merchant/dashboard/services/dashboard.api';
import { MockQrApi } from './features/merchant/qr/mocks/mock-qr.api';
import { QrApi } from './features/merchant/qr/services/qr.api';
import { MockCategoriesApi, MockSitesApi } from './features/admin/mocks/mock-admin.api';
import { CategoriesApi } from './features/admin/services/categories.api';
import { SitesApi } from './features/admin/services/sites.api';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    // El de errores va afuera: ve el error ya procesado por el de auth (que necesita el 401 crudo).
    // El de id anónimo va al final: solo identifica al dispositivo si no hay token.
    provideHttpClient(
      withFetch(),
      withInterceptors([errorInterceptor, authInterceptor, anonymousIdInterceptor]),
    ),
    // Con `useMocks` el front corre sin back: cada *.api.ts se sustituye por su versión simulada.
    ...(environment.useMocks
      ? [
          { provide: AuthApi, useClass: MockAuthApi },
          { provide: ItineraryApi, useClass: MockItineraryApi },
          { provide: CatalogApi, useClass: MockCatalogApi },
          { provide: PlacesApi, useClass: MockPlacesApi },
          { provide: PromotionsApi, useClass: MockPromotionsApi },
        ]
      : []),
    // Con sesión guardada, refresca el perfil (rol y estado) desde el back sin bloquear el arranque.
    provideAppInitializer(() => inject(AuthStore).syncProfile()),
    // Panel de administración: también con versión simulada bajo `useMocks`.
    ...(environment.useMocks
      ? [
          { provide: CategoriesApi, useClass: MockCategoriesApi },
          { provide: SitesApi, useClass: MockSitesApi },
          // Panel del comercio · Resumen (M03).
          { provide: DashboardApi, useClass: MockDashboardApi },
          // Panel del comercio · Código QR (M05).
          { provide: QrApi, useClass: MockQrApi },
        ]
      : []),
    provideServiceWorker('ngsw-worker.js', {
      enabled: !isDevMode(),
      registrationStrategy: 'registerWhenStable:30000',
    }),
  ],
};
