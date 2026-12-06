import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot } from '@angular/router';
import { AuthStore } from '../services/auth.store';
import { adminGuard } from './admin.guard';
import { guestGuard } from './guest.guard';
import { merchantGuard } from './merchant.guard';

const run = (guard: typeof merchantGuard) =>
  TestBed.runInInjectionContext(() =>
    guard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
  );

describe('guards de sesión', () => {
  const setup = (isMerchant: boolean) => {
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthStore, useValue: { isMerchant: () => isMerchant } },
        { provide: Router, useValue: { createUrlTree: (commands: string[]) => commands.join('') } },
      ],
    });
  };

  it('merchantGuard deja pasar al comercio con sesión', () => {
    setup(true);
    expect(run(merchantGuard)).toBe(true);
  });

  it('merchantGuard manda al ingreso a quien no tiene sesión', () => {
    setup(false);
    expect(run(merchantGuard)).toBe('/merchant/login');
  });

  it('guestGuard deja ver el ingreso al visitante', () => {
    setup(false);
    expect(run(guestGuard)).toBe(true);
  });

  it('guestGuard manda al panel a quien ya tiene sesión', () => {
    setup(true);
    expect(run(guestGuard)).toBe('/merchant/dashboard');
  });

  it('adminGuard deja pasar solo al administrador; si no, va al ingreso del admin', () => {
    const run2 = (isAdmin: boolean) => {
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        providers: [
          { provide: AuthStore, useValue: { isAdmin: () => isAdmin } },
          {
            provide: Router,
            useValue: { createUrlTree: (commands: string[]) => commands.join('') },
          },
        ],
      });
      return run(adminGuard);
    };

    expect(run2(true)).toBe(true);
    expect(run2(false)).toBe('/admin/login');
  });
});
