import { Component, computed, inject, signal } from '@angular/core';
import { FormField, FormRoot, email, form, required } from '@angular/forms/signals';
import { Router } from '@angular/router';
import { ApiError } from '@core/models/api.model';
import { AuthStore } from '@core/services/auth.store';
import { ActionButton } from '@shared/ui/action-button/action-button';
import { LabeledField } from '@shared/ui/labeled-field/labeled-field';
import { Notice } from '@shared/ui/notice/notice';
import { TextInput } from '@shared/ui/text-input/text-input';
import { fieldError } from '@shared/utils/field-error';
import { firstValueFrom } from 'rxjs';

interface AdminLoginModel {
  email: string;
  password: string;
}

const INVALID_CREDENTIALS =
  'El correo o la contraseña no coinciden. Revísalos e inténtalo de nuevo.';
const NOT_AN_ADMIN = 'Esta cuenta no es de administración.';

/**
 * Ingreso del panel de administración (RF-26). Usa el mismo `POST /auth/login` que el resto de
 * roles y solo deja pasar al rol `admin`. Las cuentas de admin se crean en el back con
 * `npm run admin:create` (no hay registro público).
 */
@Component({
  selector: 'app-admin-login-page',
  imports: [FormField, FormRoot, ActionButton, LabeledField, Notice, TextInput],
  templateUrl: './admin-login-page.html',
  host: { class: 'flex min-h-dvh items-center justify-center bg-canvas px-5 py-10' },
})
export class AdminLoginPage {
  private readonly auth = inject(AuthStore);
  private readonly router = inject(Router);

  private readonly model = signal<AdminLoginModel>({ email: '', password: '' });
  protected readonly error = signal<string | null>(null);

  protected readonly form = form(
    this.model,
    (path) => {
      required(path.email, { message: 'Escribe tu correo' });
      email(path.email, { message: 'Escribe un correo válido' });
      required(path.password, { message: 'Escribe tu contraseña' });
    },
    { submission: { action: () => this.signIn() } },
  );

  protected readonly emailError = computed(() => fieldError(this.form.email()));
  protected readonly passwordError = computed(() => fieldError(this.form.password()));

  private async signIn(): Promise<void> {
    this.error.set(null);
    const { email: address, password } = this.model();
    try {
      const account = await firstValueFrom(this.auth.login({ email: address.trim(), password }));
      if (account.role !== 'admin') {
        await firstValueFrom(this.auth.logout(null));
        this.error.set(NOT_AN_ADMIN);
        return;
      }
      await this.router.navigateByUrl('/admin');
    } catch (error) {
      const { status, message } = error as Partial<ApiError>;
      this.error.set(
        status === 401
          ? INVALID_CREDENTIALS
          : (message ?? 'No pudimos ingresar. Inténtalo de nuevo.'),
      );
    }
  }
}
