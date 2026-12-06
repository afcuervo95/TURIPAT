import { TestBed } from '@angular/core/testing';
import { ConfirmService } from './confirm';

describe('ConfirmService', () => {
  let service: ConfirmService;

  beforeEach(() => {
    service = TestBed.inject(ConfirmService);
  });

  it('publica la pregunta y devuelve true al confirmar', async () => {
    const answer = service.ask({ title: '¿Seguro?' });

    expect(service.request()?.title).toBe('¿Seguro?');
    service.resolve(true);

    expect(await answer).toBe(true);
    expect(service.request()).toBeNull();
  });

  it('devuelve false al cancelar', async () => {
    const answer = service.ask({ title: '¿Seguro?' });
    service.resolve(false);

    expect(await answer).toBe(false);
  });

  it('una pregunta nueva descarta la anterior como «no»', async () => {
    const first = service.ask({ title: 'Primera' });
    const second = service.ask({ title: 'Segunda' });

    expect(await first).toBe(false);
    expect(service.request()?.title).toBe('Segunda');
    service.resolve(true);
    expect(await second).toBe(true);
  });

  it('resolve sin pregunta abierta no hace nada', () => {
    expect(() => service.resolve(true)).not.toThrow();
  });
});
