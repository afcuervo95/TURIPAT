import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthStore, LOGIN_URL } from '../services/auth.store';

/** Solo entra una cuenta de comercio con sesión; si no, va al ingreso. */
export const merchantGuard: CanActivateFn = () => {
  const store = inject(AuthStore);
  return store.isMerchant() ? true : inject(Router).createUrlTree([LOGIN_URL]);
};
