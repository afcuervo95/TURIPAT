import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { TouristNavItem } from '../tourist-nav';
import { TouristBottomNav } from './tourist-bottom-nav';

@Component({ template: '' })
class Blank {}

const ITEMS: readonly TouristNavItem[] = [
  { label: 'Explorar', route: '/explore', icon: 'compass' },
  { label: 'Ruta', route: '/route', icon: 'route' },
];

describe('TouristBottomNav', () => {
  let root: HTMLElement;

  const setup = async () => {
    TestBed.configureTestingModule({
      imports: [TouristBottomNav],
      providers: [
        provideRouter([
          { path: 'explore', component: Blank },
          { path: 'route', component: Blank },
        ]),
      ],
    });
    const fixture = TestBed.createComponent(TouristBottomNav);
    fixture.componentRef.setInput('items', ITEMS);
    await fixture.whenStable();
    root = fixture.nativeElement as HTMLElement;
    return fixture;
  };

  it('arma una pestaña por módulo de la configuración', async () => {
    await setup();
    const links = [...root.querySelectorAll<HTMLAnchorElement>('nav a')];

    expect(links.map((a) => a.textContent?.trim())).toEqual(['Explorar', 'Ruta']);
    expect(links.map((a) => a.getAttribute('href'))).toEqual(['/explore', '/route']);
  });

  it('marca como activa la pestaña de la página actual', async () => {
    const fixture = await setup();
    await TestBed.inject(Router).navigateByUrl('/route');
    fixture.detectChanges();

    const [explorar, ruta] = [...root.querySelectorAll('nav a')];
    expect(ruta?.getAttribute('aria-current')).toBe('page');
    expect(ruta?.classList.contains('text-brand!')).toBe(true);
    expect(explorar?.getAttribute('aria-current')).toBeNull();
  });

  it('agrupa las pestañas al centro de la barra, sin repartirlas a todo el ancho', async () => {
    await setup();

    expect(root.querySelector('nav')?.className).toContain('justify-center');
    expect(root.querySelector('nav a')?.className).toContain('max-w-32');
  });

  it('cada pestaña lleva la animación al pasar el cursor', async () => {
    await setup();
    const link = root.querySelector('nav a')!;

    expect(link.className).toContain('group');
    expect(link.querySelector('app-icon')?.className).toContain('group-hover:-translate-y-0.5');
  });
});
