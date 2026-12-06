import { TestBed } from '@angular/core/testing';
import { Badge } from './badge';

describe('Badge', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [Badge] }).compileComponents();
  });

  it('should create', () => {
    const fixture = TestBed.createComponent(Badge);
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('should apply the tone classes to the badge', () => {
    const fixture = TestBed.createComponent(Badge);
    fixture.componentRef.setInput('tone', 'brand');
    fixture.detectChanges();
    const span = fixture.nativeElement.querySelector('span') as HTMLSpanElement;
    expect(span.className).toContain('bg-brand-soft');
    expect(span.className).toContain('text-brand-deep');
  });
});
