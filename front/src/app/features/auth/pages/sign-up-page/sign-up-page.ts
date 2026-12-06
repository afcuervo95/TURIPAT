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
} from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { TOURIST_HOME_URL } from '@core/config/routes.config';
import { ApiError } from '@core/models/api.model';
import { AuthStore } from '@core/services/auth.store';
import { ActionButton } from '@shared/ui/action-button/action-button';
import { LabeledField } from '@shared/ui/labeled-field/labeled-field';
import { Notice } from '@shared/ui/notice/notice';
import { TextInput } from '@shared/ui/text-input/text-input';
import { fieldError } from '@shared/utils/field-error';
import { firstValueFrom } from 'rxjs';
import { TouristAuthShell } from '../../components/tourist-auth-shell/tourist-auth-shell';

interface SignUpModel {
  name: string;
  email: string;
  password: string;
}

/** T11 · Crear cuenta del turista (RF-02, RF-03). Opcional: para explorar no hace falta. */
@Component({
  selector: 'app-sign-up-page',
  imports: [
    FormField,
    FormRoot,
    RouterLink,
    ActionButton,
    LabeledField,
    Notice,
    TextInput,
    TouristAuthShell,
  ],
  templateUrl: './sign-up-page.html',
})
export class SignUpPage {
  private readonly auth = inject(AuthStore);
  private readonly router = inject(Router);

  private readonly model = signal<SignUpModel>({ name: '', email: '', password: '' });
  protected readonly notice = signal<{ kind: 'error' | 'info'; text: string } | null>(null);

  protected readonly form = form(
    this.model,
    (path) => {
      required(path.name, { message: 'Escribe tu nombre' });
      maxLength(path.name, 120, { message: 'El nombre no puede superar 120 caracteres' });
      required(path.email, { message: 'Escribe tu correo' });
      email(path.email, { message: 'Escribe un correo válido, por ejemplo nombre@correo.com' });
      required(path.password, { message: 'Escribe una contraseña' });
      minLength(path.password, 8, { message: 'La contraseña necesita al menos 8 caracteres' });
      pattern(path.password, /[A-Za-z]/, { message: 'La contraseña necesita al menos una letra' });
      pattern(path.password, /\d/, { message: 'La contraseña necesita al menos un número' });
    },
    { submission: { action: () => this.signUp() } },
  );

  protected readonly nameError = computed(() => fieldError(this.form.name()));
  protected readonly emailError = computed(() => fieldError(this.form.email()));
  protected readonly passwordError = computed(() => fieldError(this.form.password()));

  private async signUp(): Promise<void> {
    this.notice.set(null);
    const { name, email: address, password } = this.model();
    try {
      await firstValueFrom(
        this.auth.registerTourist({ name: name.trim(), email: address.trim(), password }),
      );
      await this.router.navigateByUrl(TOURIST_HOME_URL);
    } catch (error) {
      const { message } = error as Partial<ApiError>;
      this.notice.set({
        kind: 'error',
        text: message ?? 'No pudimos crear tu cuenta. Inténtalo de nuevo.',
      });
    }
  }
}
