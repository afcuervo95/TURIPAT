import { fieldError } from './field-error';

const state = (touched: boolean, messages: (string | undefined)[]) => ({
  touched: () => touched,
  errors: () => messages.map((message) => ({ message })),
});

describe('fieldError', () => {
  it('no muestra errores antes de que el usuario toque el campo', () => {
    expect(fieldError(state(false, ['Obligatorio']))).toBeNull();
  });

  it('devuelve el primer mensaje cuando el campo fue tocado', () => {
    expect(fieldError(state(true, ['Obligatorio', 'Otro']))).toBe('Obligatorio');
  });

  it('devuelve null si no hay errores o falta el mensaje', () => {
    expect(fieldError(state(true, []))).toBeNull();
    expect(fieldError(state(true, [undefined]))).toBeNull();
  });
});
