import { TestBed } from '@angular/core/testing';
import { PromotionBrief } from '@core/models/promotion.model';
import { PromoCard } from './promo-card';

const promotion: PromotionBrief = {
  id: 'promo-1',
  title: '10 % en artesanías',
  discountType: 'percentage',
  value: 10,
  expiresAt: '2026-12-31T12:00:00.000Z',
  limit: { perDay: null, total: null },
};

describe('PromoCard', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [PromoCard] }).compileComponents();
  });

  it('muestra el título y el vencimiento', () => {
    const fixture = TestBed.createComponent(PromoCard);
    fixture.componentRef.setInput('promotion', promotion);
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('10 % en artesanías');
    expect(text).toMatch(/Vence el \d+ de diciembre/);
  });

  it('no ofrece «Obtener cupón» ni pide iniciar sesión', () => {
    const fixture = TestBed.createComponent(PromoCard);
    fixture.componentRef.setInput('promotion', promotion);
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;
    expect(fixture.nativeElement.querySelector('button')).toBeNull();
    expect(text).not.toContain('Obtener cupón');
    expect(text).not.toContain('iniciar sesión');
  });
});
