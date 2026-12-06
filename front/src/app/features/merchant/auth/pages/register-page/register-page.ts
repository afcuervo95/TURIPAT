import { Component, computed, inject, signal } from '@angular/core';
import {
  FormField,
  FormRoot,
  email,
  form,
  maxLength,
  minLength,
  pattern,
  required,
  validate,
} from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { MERCHANT_HOME_URL } from '@core/guards/guest.guard';
import { ApiError } from '@core/models/api.model';
import { AuthStore } from '@core/services/auth.store';
import { ActionButton } from '@shared/ui/action-button/action-button';
import { Icon } from '@shared/ui/icon/icon';
import { LabeledField } from '@shared/ui/labeled-field/labeled-field';
import { Notice } from '@shared/ui/notice/notice';
import { TextInput } from '@shared/ui/text-input/text-input';
import { fieldError } from '@shared/utils/field-error';
import { isValidNit } from '@shared/utils/nit';
import { firstValueFrom } from 'rxjs';
import { BenefitList } from '../../components/benefit-list/benefit-list';
import { BrandPanel } from '../../components/brand-panel/brand-panel';

interface RegisterModel {
  name: string;
  address: string;
  email: string;
  password: string;
  nit: string;
  digit: string;
  accepted: boolean;
}

interface NitMessage {
  kind: 'ok' | 'error';
  text: string;
}

const NIT_FORMAT = /^\d{6,15}$/;
const DIGIT_FORMAT = /^\d$/;

/** M01 · Registro del comercio con NIT (RF-15). */
@Component({
  selector: 'app-register-page',
  imports: [
    FormField,
    FormRoot,
    RouterLink,
    ActionButton,
    Icon,
    LabeledField,
    Notice,
    TextInput,
    BenefitList,
    BrandPanel,
  ],
  templateUrl: './register-page.html',
})
export class RegisterPage {
  private readonly auth = inject(AuthStore);
  private readonly router = inject(Router);

  private readonly model = signal<RegisterModel>({
    name: '',
    address: '',
    email: '',
    password: '',
    nit: '',
    digit: '',
    accepted: false,
  });
  protected readonly notice = signal<{ kind: 'error' | 'info'; text: string } | null>(null);

  protected readonly form = form(
    this.model,
    (path) => {
      required(path.name, { message: 'Escribe el nombre de tu establecimiento' });
      maxLength(path.name, 120, { message: 'El nombre no puede superar 120 caracteres' });
      required(path.address, { message: 'Escribe la dirección de tu establecimiento' });
      maxLength(path.address, 200, { message: 'La dirección no puede superar 200 caracteres' });
      required(path.email, { message: 'Escribe tu correo' });
      email(path.email, { message: 'Escribe un correo válido, por ejemplo nombre@correo.com' });
      required(path.password, { message: 'Escribe una contraseña' });
      minLength(path.password, 8, { message: 'La contraseña necesita al menos 8 caracteres' });
      pattern(path.password, /[A-Za-z]/, { message: 'La contraseña necesita al menos una letra' });
      pattern(path.password, /\d/, { message: 'La contraseña necesita al menos un número' });
      required(path.nit, { message: 'Escribe el NIT' });
      pattern(path.nit, NIT_FORMAT, {
        message: 'El NIT son entre 6 y 15 dígitos, sin puntos ni guiones',
      });
      required(path.digit, { message: 'Escribe el dígito de verificación' });
      pattern(path.digit, DIGIT_FORMAT, { message: 'El dígito es un solo número' });
      validate(path.digit, ({ value, valueOf }) => {
        const nit = valueOf(path.nit);
        if (!NIT_FORMAT.test(nit) || !DIGIT_FORMAT.test(value())) return undefined;
        return isValidNit(nit, Number(value()))
          ? undefined
          : { kind: 'nit', message: 'El dígito de verificación no corresponde al NIT.' };
      });
      required(path.accepted, { message: 'Acepta el tratamiento de datos para crear tu cuenta' });
    },
    { submission: { action: () => this.register() } },
  );

  protected readonly nameError = computed(() => fieldError(this.form.name()));
  protected readonly addressError = computed(() => fieldError(this.form.address()));
  protected readonly emailError = computed(() => fieldError(this.form.email()));
  protected readonly passwordError = computed(() => fieldError(this.form.password()));
  protected readonly acceptedError = computed(() => fieldError(this.form.accepted()));

  /** Mensaje bajo el NIT: el cruce con el dígito se valida en vivo; el resto, al tocar el campo. */
  protected readonly nitMessage = computed<NitMessage | null>(() => {
    const { nit, digit } = this.form;
    const mismatch = digit()
      .errors()
      .find((error) => error.kind === 'nit');
    const text = mismatch?.message ?? fieldError(nit()) ?? fieldError(digit());
    if (text) return { kind: 'error', text };
    return nit().valid() && digit().valid()
      ? { kind: 'ok', text: 'El dígito de verificación es correcto.' }
      : null;
  });

  protected showPrivacyNotice(): void {
    this.notice.set({ kind: 'info', text: 'La política de privacidad estará disponible pronto.' });
  }

  private async register(): Promise<void> {
    this.notice.set(null);
    const { name, email: address, password, nit, digit } = this.model();
    try {
      // `address` queda fuera: el back aún no la recibe (contrato pendiente). `phone` tampoco se pide en M01.
      await firstValueFrom(
        this.auth.registerMerchant({
          legalName: name.trim(),
          nit: { number: nit, checkDigit: Number(digit) },
          contactEmail: address.trim(),
          email: address.trim(),
          password,
        }),
      );
      await this.router.navigateByUrl(MERCHANT_HOME_URL);
    } catch (error) {
      const { message } = error as Partial<ApiError>;
      this.notice.set({
        kind: 'error',
        text: message ?? 'No pudimos crear tu cuenta. Inténtalo de nuevo.',
      });
    }
  }
}
