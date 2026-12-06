import { ChangeDetectorRef, Component, inject, signal } from '@angular/core';
import { Badge } from '@shared/ui/badge/badge';
import { Button } from '@shared/ui/button/button';
import { Icon } from '@shared/ui/icon/icon';
import { Notice } from '@shared/ui/notice/notice';
import { QrScanner } from '../../components/qr-scanner/qr-scanner';
import {
  CouponError,
  CouponRedemptionItem,
  MerchantCoupon,
} from '../../models/coupon.model';
import { CouponsApi } from '../../services/coupons.api';
import { couponStatusLabel, formatDate, formatMoment } from '../../utils/coupon-time';

/** M07 · «Canjear cupón en caja» (RF-20 · Mockups 29/30/39). */
@Component({
  selector: 'app-redeem-page',
  imports: [Badge, Button, Icon, Notice, QrScanner],
  templateUrl: './redeem-page.html',
})
export class RedeemPage {
  private readonly api = inject(CouponsApi);
  private readonly cdr = inject(ChangeDetectorRef);

  protected readonly code = signal('');
  protected readonly coupon = signal<MerchantCoupon | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly notice = signal<string | null>(null);
  protected readonly recent = signal<CouponRedemptionItem[]>([]);
  protected readonly scanning = signal(false);
  protected readonly busy = signal(false);

  protected readonly formatDate = formatDate;
  protected readonly formatMoment = formatMoment;
  protected readonly couponStatusLabel = couponStatusLabel;

  constructor() {
    this.api.redemptions().subscribe((items) => {
      this.recent.set(items);
      this.cdr.markForCheck();
    });
  }

  protected onCode(event: Event): void {
    // El código se dicta en la caja: se muestra en mayúsculas como el QR.
    this.code.set((event.target as HTMLInputElement).value.toUpperCase());
  }

  /** «Validar» — revisa el código antes de dar el descuento (mockup 29/30/39). */
  protected validate(): void {
    const code = this.code().trim();
    if (!code) {
      this.error.set('Escribe el código del cupón');
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    this.notice.set(null);
    this.api.validate(code).subscribe({
      next: (coupon) => {
        this.coupon.set(coupon);
        this.busy.set(false);
        this.cdr.markForCheck();
      },
      error: (failure: CouponError) => {
        this.coupon.set(null);
        this.error.set(failure?.message ?? 'No encontramos ese código');
        this.busy.set(false);
        this.cdr.markForCheck();
      },
    });
  }

  /** «Marcar como redimido» — el cupón no se puede volver a usar (RF-20). */
  protected redeem(): void {
    const coupon = this.coupon();
    if (!coupon) return;
    this.busy.set(true);
    this.error.set(null);
    this.api.redeem(coupon.code).subscribe({
      next: (redeemed) => {
        this.coupon.set(redeemed);
        this.notice.set('Cupón redimido. Ya no se puede volver a usar.');
        this.busy.set(false);
        this.reload();
        this.cdr.markForCheck();
      },
      error: (failure: CouponError) => {
        this.error.set(failure?.message ?? 'No pudimos canjear el cupón');
        this.busy.set(false);
        this.cdr.markForCheck();
      },
    });
  }

  /** El escáner leyó un QR: se escribe en el campo y se valida solo. */
  protected onScan(code: string): void {
    this.scanning.set(false);
    this.code.set(code.toUpperCase());
    this.validate();
  }

  private reload(): void {
    this.api.redemptions().subscribe((items) => {
      this.recent.set(items);
      this.cdr.markForCheck();
    });
  }
}
