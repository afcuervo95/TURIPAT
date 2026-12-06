import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TouristLayout } from './tourist-layout';

describe('TouristLayout', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TouristLayout],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  it('should create', () => {
    const fixture = TestBed.createComponent(TouristLayout);
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('should render the bottom navigation items', () => {
    const fixture = TestBed.createComponent(TouristLayout);
    fixture.detectChanges();
    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Explorar');
    expect(text).toContain('Ruta');
    expect(text).toContain('Mis rutas');
  });
});
