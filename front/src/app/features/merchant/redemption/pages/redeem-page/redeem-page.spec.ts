import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Observable, of, throwError } from 'rxjs';
import {
  CouponRedemptionItem,
  MerchantCoupon,
} from '../../models/coupon.model';
import { COUPON_DEMO, REDEMPTIONS_DEMO } from '../../services/coupons.demo';
import { CouponsApi } from '../../services/coupons.api';
import { RedeemPage } from './redeem-page';

class CouponsApiStub {
  readonly validated: string[] = [];
  readonly redeemed: string[] = [];

  validate(code: string): Observable<MerchantCoupon> {
    this.validated.push(code);
    // El back normaliza el código dictado: «CER-7K4M-29» → «CER7K4M29».
    return of({ ...COUPON_DEMO, code: code.replace(/[^A-Z0-9]/g, '') });
  }

  redeem(code: string): Observable<MerchantCoupon> {
    this.redeemed.push(code);
    return of({
      ...COUPON_DEMO,
      code,
      status: 'redeemed' as const,
      redeemedAt: new Date().toISOString(),
    });
  }

  redemptions(): Observable<CouponRedemptionItem[]> {
    return of(REDEMPTIONS_DEMO);
  }
}

describe('RedeemPage (M07 · «Canjear cupón»)', () => {
  let fixture: ComponentFixture<RedeemPage>;
  let api: CouponsApiStub;

  beforeEach(async () => {
    api = new CouponsApiStub();
    await TestBed.configureTestingModule({
      imports: [RedeemPage],
      providers: [{ provide: CouponsApi, useValue: api }],
    }).compileComponents();

    fixture = TestBed.createComponent(RedeemPage);
    fixture.detectChanges();
  });

  const host = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const button = (label: string): HTMLButtonElement =>
    [...host().querySelectorAll('button')].find((item) => item.textContent?.includes(label))!;
  const typeCode = (value: string): void => {
    const input = host().querySelector('#coupon-code') as HTMLInputElement;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  };

  it('muestra los canjes recientes con sus badges (Mockup 29/30/39)', () => {
    expect(host().textContent).toContain('Canjes recientes');
    expect(host().textContent).toContain('Redimido');
    expect(host().textContent).toContain('Vencido');
    expect(host().textContent).toContain('Pinta tu pieza, 2x1');
  });

  it('«Validar» consulta el código en mayúsculas y muestra el cupón válido', () => {
    const input = host().querySelector('#coupon-code') as HTMLInputElement;
    input.value = 'cer-7k4m-29';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    button('Validar').click();
    fixture.detectChanges();

    expect(api.validated).toEqual(['CER-7K4M-29']);
    expect(host().textContent).toContain('Cupón válido');
    expect(host().textContent).toContain('10% en artesanías');
    expect(host().textContent).toContain('Sin redimir');
    expect(button('Marcar como redimido')).toBeTruthy();
  });

  it('«Marcar como redimido» canjea el cupón y ya no se puede volver a usar', () => {
    typeCode('cer-7k4m-29');
    button('Validar').click();
    fixture.detectChanges();
    button('Marcar como redimido').click();
    fixture.detectChanges();

    expect(api.redeemed).toEqual(['CER7K4M29']);
    expect(host().textContent).toContain('Cupón redimido');
    expect(host().textContent).toContain('Redimido');
    expect(button('Marcar como redimido')).toBeUndefined();
  });

  it('muestra el error del cajero cuando el cupón no pasa (p. ej. ya redimido)', () => {
    api.validate = () =>
      throwError(() => ({ code: 'COUPON_REDEEMED', message: 'Este cupón ya fue redimido' }));
    typeCode('cer-7k4m-29');
    button('Validar').click();
    fixture.detectChanges();

    expect(host().textContent).toContain('Este cupón ya fue redimido');
    expect(host().textContent).not.toContain('Cupón válido');
  });

  it('pide el código si se valida vacío', () => {
    button('Validar').click();
    fixture.detectChanges();

    expect(api.validated).toEqual([]);
    expect(host().textContent).toContain('Escribe el código del cupón');
  });
});
