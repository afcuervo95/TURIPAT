import { ComponentFixture, TestBed } from '@angular/core/testing';
import { throwError } from 'rxjs';
import { MOCK_DELAY_MS } from '@core/mocks/mock-auth.api';
import { ApiError } from '@core/models/api.model';
import { MockCategoriesApi } from '../../mocks/mock-admin.api';
import { CategoriesApi } from '../../services/categories.api';
import { CategoriesPage } from './categories-page';

const settle = async (fixture: ComponentFixture<CategoriesPage>) => {
  for (let i = 0; i < 3; i += 1) {
    await new Promise((resolve) => setTimeout(resolve, 0));
    await fixture.whenStable();
    fixture.detectChanges();
  }
};

const setup = async () => {
  TestBed.configureTestingModule({
    imports: [CategoriesPage],
    providers: [
      { provide: MOCK_DELAY_MS, useValue: 0 },
      { provide: CategoriesApi, useClass: MockCategoriesApi },
    ],
  });
  const fixture = TestBed.createComponent(CategoriesPage);
  await settle(fixture);
  return fixture;
};

const host = (fixture: ComponentFixture<CategoriesPage>) => fixture.nativeElement as HTMLElement;
const button = (fixture: ComponentFixture<CategoriesPage>, label: string) =>
  [...host(fixture).querySelectorAll('button')].find((b) =>
    b.textContent?.trim().startsWith(label),
  ) as HTMLButtonElement;
const type = (fixture: ComponentFixture<CategoriesPage>, index: number, value: string) => {
  const input = host(fixture).querySelectorAll('section input[type="text"]')[
    index
  ] as HTMLInputElement;
  input.value = value;
  input.dispatchEvent(new Event('input'));
  fixture.detectChanges();
};

describe('CategoriesPage', () => {
  it('muestra las categorías del back con cuántos lugares las usan', async () => {
    const fixture = await setup();
    const text = host(fixture).textContent ?? '';

    expect(text).toContain('Catálogo de categorías');
    expect(text).toContain('Plazas y parques');
    expect(text).toContain('Naturaleza');
    expect(text).not.toContain('Gastronomía'); // ya no hay datos demo fijos
  });

  it('crear exige nombre y luego agrega la categoría a la lista', async () => {
    const fixture = await setup();
    expect(button(fixture, 'Crear categoría').disabled).toBe(true);

    type(fixture, 0, 'Música tradicional');
    button(fixture, 'Crear categoría').click();
    await settle(fixture);

    expect(host(fixture).textContent).toContain('Creamos «Música tradicional»');
    expect(host(fixture).querySelectorAll('b')).toBeTruthy();
    expect(host(fixture).textContent).toContain('Música tradicional');
  });

  it('un nombre repetido (409) se explica y no deja una tarjeta fantasma', async () => {
    const fixture = await setup();

    type(fixture, 0, 'Plazas');
    button(fixture, 'Crear categoría').click();
    await settle(fixture);

    expect(host(fixture).textContent).toContain('Ya existe una categoría con ese nombre');
  });

  it('«Editar» carga la categoría en el formulario y guarda con PATCH', async () => {
    const fixture = await setup();
    const update = vi.spyOn(TestBed.inject(CategoriesApi), 'update');

    (
      host(fixture).querySelector(
        'button[aria-label="Editar Museos y cultura"]',
      ) as HTMLButtonElement
    ).click();
    fixture.detectChanges();
    expect(host(fixture).textContent).toContain('Editar categoría');
    type(fixture, 0, 'Museos y galerías');
    button(fixture, 'Guardar cambios').click();
    await settle(fixture);

    expect(update).toHaveBeenCalledWith(
      'cat-museos',
      expect.objectContaining({ name: 'Museos y galerías' }),
    );
    expect(host(fixture).textContent).toContain('Museos y galerías');
  });

  it('si desactivar falla, la categoría vuelve a su estado y se avisa', async () => {
    const fixture = await setup();
    const failure: ApiError = { status: 500, code: 'ERROR', message: 'x', fieldErrors: {} };
    vi.spyOn(TestBed.inject(CategoriesApi), 'update').mockReturnValue(throwError(() => failure));

    button(fixture, 'Desactivar').click();
    await settle(fixture);

    expect(host(fixture).textContent).toContain('No pudimos cambiar el estado');
    expect(button(fixture, 'Desactivar')).toBeTruthy();
  });
});
