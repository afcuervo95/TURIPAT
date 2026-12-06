import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthStore } from '../services/auth.store';

/** Ingreso del panel de administración (mismo `POST /auth/login`, solo para el rol admin). */
export const ADMIN_LOGIN_URL = '/admin/login';

/** Solo entra una cuenta de administrador con sesión; si no, va al ingreso del admin. */
export const adminGuard: CanActivateFn = () =>
  inject(AuthStore).isAdmin() ? true : inject(Router).createUrlTree([ADMIN_LOGIN_URL]);
