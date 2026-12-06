import { TestBed } from '@angular/core/testing';
import { Icon } from './icon';

describe('Icon', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [Icon] }).compileComponents();
  });

  it('should create', () => {
    const fixture = TestBed.createComponent(Icon);
    fixture.componentRef.setInput('name', 'back');
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('should render an svg with the icon path', () => {
    const fixture = TestBed.createComponent(Icon);
    fixture.componentRef.setInput('name', 'check');
    fixture.detectChanges();
    const path = fixture.nativeElement.querySelector('svg path') as SVGPathElement;
    expect(path.getAttribute('d')).toContain('M5 12.5');
  });
});
