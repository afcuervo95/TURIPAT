import { Component, computed, inject, signal } from '@angular/core';
import { FormField, FormRoot, email, form, required } from '@angular/forms/signals';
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

interface SignInModel {
  email: string;
  password: string;
}

const INVALID_CREDENTIALS =
  'El correo o la contraseña no coinciden. Revísalos e inténtalo de nuevo.';
const NOT_A_TOURIST =
  'Esta cuenta no es de turista. Los comercios ingresan desde el panel de comercio.';

/** Iniciar sesión del turista (opcional, RF-02). Mismo login del back que el comercio; aquí solo entra un turista. */
@Component({
  selector: 'app-sign-in-page',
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
  templateUrl: './sign-in-page.html',
})
export class SignInPage {
  private readonly auth = inject(AuthStore);
  private readonly router = inject(Router);

  private readonly model = signal<SignInModel>({ email: '', password: '' });
  protected readonly notice = signal<{ kind: 'error' | 'info'; text: string } | null>(null);

  protected readonly form = form(
    this.model,
    (path) => {
      required(path.email, { message: 'Escribe tu correo' });
      email(path.email, { message: 'Escribe un correo válido, por ejemplo nombre@correo.com' });
      required(path.password, { message: 'Escribe tu contraseña' });
    },
    { submission: { action: () => this.signIn() } },
  );

  protected readonly emailError = computed(() => fieldError(this.form.email()));
  protected readonly passwordError = computed(() => fieldError(this.form.password()));

  private async signIn(): Promise<void> {
    this.notice.set(null);
    const { email: address, password } = this.model();
    try {
      const account = await firstValueFrom(this.auth.login({ email: address.trim(), password }));
      // El back deja entrar a cualquier rol con el mismo login; esta pantalla es del turista.
      if (account.role !== 'tourist') {
        await firstValueFrom(this.auth.logout(null));
        this.notice.set({ kind: 'error', text: NOT_A_TOURIST });
        return;
      }
      await this.router.navigateByUrl(TOURIST_HOME_URL);
    } catch (error) {
      const { status, message } = error as Partial<ApiError>;
      this.notice.set({
        kind: 'error',
        text:
          status === 401
            ? INVALID_CREDENTIALS
            : (message ?? 'No pudimos iniciar tu sesión. Inténtalo de nuevo.'),
      });
    }
  }
}
