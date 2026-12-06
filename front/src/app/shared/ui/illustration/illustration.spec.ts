import { TestBed } from '@angular/core/testing';
import { Illustration } from './illustration';

describe('Illustration', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [Illustration] }).compileComponents();
  });

  it('should create', () => {
    const fixture = TestBed.createComponent(Illustration);
    fixture.componentRef.setInput('kind', 'temple');
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('should render the line-art svg', () => {
    const fixture = TestBed.createComponent(Illustration);
    fixture.componentRef.setInput('kind', 'coffee');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('svg')).toBeTruthy();
  });
});
