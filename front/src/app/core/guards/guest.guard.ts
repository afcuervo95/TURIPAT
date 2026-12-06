import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthStore } from '../services/auth.store';

export const MERCHANT_HOME_URL = '/merchant/dashboard';

/** Ingreso y registro: si el comercio ya tiene sesión, salta directo a su panel. */
export const guestGuard: CanActivateFn = () => {
  const store = inject(AuthStore);
  return store.isMerchant() ? inject(Router).createUrlTree([MERCHANT_HOME_URL]) : true;
};
