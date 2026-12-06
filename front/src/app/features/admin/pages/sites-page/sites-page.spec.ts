import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MOCK_DELAY_MS } from '@core/mocks/mock-auth.api';
import { ConfirmService } from '@core/services/confirm';
import { MockCategoriesApi, MockSitesApi } from '../../mocks/mock-admin.api';
import { CategoriesApi } from '../../services/categories.api';
import { SitesApi } from '../../services/sites.api';
import { SitesPage, scheduleLabel } from './sites-page';

const settle = async (fixture: ComponentFixture<SitesPage>) => {
  for (let i = 0; i < 3; i += 1) {
    await new Promise((resolve) => setTimeout(resolve, 0));
    await fixture.whenStable();
    fixture.detectChanges();
  }
};

const setup = async (confirmed = true) => {
  TestBed.configureTestingModule({
    imports: [SitesPage],
    providers: [
      { provide: MOCK_DELAY_MS, useValue: 0 },
      { provide: CategoriesApi, useClass: MockCategoriesApi },
      { provide: SitesApi, useClass: MockSitesApi },
      { provide: ConfirmService, useValue: { ask: () => Promise.resolve(confirmed) } },
    ],
  });
  const fixture = TestBed.createComponent(SitesPage);
  await settle(fixture);
  return fixture;
};

const host = (fixture: ComponentFixture<SitesPage>) => fixture.nativeElement as HTMLElement;
const text = (fixture: ComponentFixture<SitesPage>) => host(fixture).textContent ?? '';
const button = (fixture: ComponentFixture<SitesPage>, label: string) =>
  [...host(fixture).querySelectorAll('button')].find((b) =>
    b.textContent?.trim().startsWith(label),
  ) as HTMLButtonElement;
const fill = (fixture: ComponentFixture<SitesPage>, placeholderOrIndex: number, value: string) => {
  const input = host(fixture).querySelectorAll('section:last-of-type input[type="text"]')[
    placeholderOrIndex
  ] as HTMLInputElement;
  input.value = value;
  input.dispatchEvent(new Event('input'));
  fixture.detectChanges();
};

describe('SitesPage', () => {
  it('lista los sitios del back y abre el primero en el formulario', async () => {
    const fixture = await setup();

    expect(text(fixture)).toContain('Plaza de Bolívar');
    expect(text(fixture)).toContain('Centro Cultural Lucy Tejada');
    expect(text(fixture)).toContain('Editar sitio');
    expect(text(fixture)).toContain('Plazas y parques');
    expect(text(fixture)).not.toContain('Catedral Nuestra Señora'); // sin datos demo fijos
  });

  it('un sitio nuevo exige los datos que pide el back antes de crearlo', async () => {
    const fixture = await setup();

    button(fixture, 'Nuevo').click();
    fixture.detectChanges();

    expect(text(fixture)).toContain('Nuevo sitio');
    expect(button(fixture, 'Crear sitio').disabled).toBe(true);
    expect(text(fixture)).toContain('Escribe el nombre.');
    expect(text(fixture)).toContain('Elige al menos una categoría.');
  });

  it('crea un sitio completo en borrador y aparece en la lista', async () => {
    const fixture = await setup();
    button(fixture, 'Nuevo').click();
    fixture.detectChanges();

    fill(fixture, 0, 'Parque Olaya Herrera');
    fill(fixture, 1, 'Parque junto a la antigua estación');
    button(fixture, 'Plazas y parques').click();
    fixture.detectChanges();
    fill(fixture, 2, 'Calle 14 con Carrera 13');
    fill(fixture, 4, '4,8166');
    fill(fixture, 5, '-75,7019');
    button(fixture, 'Crear sitio').click();
    await settle(fixture);

    expect(text(fixture)).toContain('Creamos «Parque Olaya Herrera» en borrador');
    expect(text(fixture)).toContain('Editar sitio');
  });

  it('publicar usa la respuesta del back', async () => {
    const fixture = await setup();
    [...host(fixture).querySelectorAll('button')]
      .find((b) => b.textContent?.includes('Centro Cultural Lucy Tejada'))!
      .click();
    fixture.detectChanges();

    button(fixture, 'Publicar').click();
    await settle(fixture);

    expect(text(fixture)).toContain('Sitio publicado');
    expect(button(fixture, 'Despublicar')).toBeTruthy();
  });

  it('eliminar pide confirmación y quita el sitio de la lista', async () => {
    const fixture = await setup();

    button(fixture, 'Eliminar').click();
    await settle(fixture);

    expect(text(fixture)).toContain('Eliminamos «Plaza de Bolívar»');
    expect([...host(fixture).querySelectorAll('button b')].map((b) => b.textContent)).not.toContain(
      'Plaza de Bolívar',
    );
  });

  it('si no se confirma, no elimina', async () => {
    const fixture = await setup(false);

    button(fixture, 'Eliminar').click();
    await settle(fixture);

    expect(text(fixture)).not.toContain('Eliminamos');
  });

  it('subir una foto la muestra en el sitio', async () => {
    const fixture = await setup();
    const input = host(fixture).querySelector('input[type="file"]') as HTMLInputElement;
    Object.defineProperty(input, 'files', {
      value: [new File(['x'], 'foto.jpg', { type: 'image/jpeg' })],
    });

    input.dispatchEvent(new Event('change'));
    await settle(fixture);

    expect(text(fixture)).toContain('Fotos (1/8)');
  });

  it('el horario se resume en una etiqueta legible', () => {
    expect(
      scheduleLabel({ openDays: [1, 2, 3, 4, 5, 6, 7], opensAt: '05:00', closesAt: '23:00' }),
    ).toBe('Todos los días · 05:00 a 23:00');
    expect(scheduleLabel({ openDays: [1, 2, 3], opensAt: '09:00', closesAt: '17:00' })).toBe(
      'L M X · 09:00 a 17:00',
    );
    expect(scheduleLabel({ openDays: [], opensAt: '09:00', closesAt: '17:00' })).toBe('Cerrado');
  });
});
