interface FieldStateLike {
  touched(): boolean;
  errors(): readonly { message?: string }[];
}

/** Primer mensaje de error de un campo de Signal Forms, solo después de que el usuario lo tocó. */
export const fieldError = (state: FieldStateLike): string | null =>
  state.touched() ? (state.errors()[0]?.message ?? null) : null;
