import { Component, computed, inject, signal } from '@angular/core';
import { FormField, FormRoot, email, form, required } from '@angular/forms/signals';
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
import { firstValueFrom } from 'rxjs';
import { AuthCard } from '../../components/auth-card/auth-card';

interface LoginModel {
  email: string;
  password: string;
}

interface NoticeMessage {
  kind: 'error' | 'info';
  text: string;
}

const INVALID_CREDENTIALS =
  'El correo o la contraseña no coinciden. Revísalos e inténtalo de nuevo.';
const NOT_A_MERCHANT =
  'Esta cuenta no es de un comercio. El panel es solo para comercios; usa la cuenta de tu negocio.';

/** M02 · Inicio de sesión del comercio (RF-16, RNF-07). */
@Component({
  selector: 'app-login-page',
  imports: [
    FormField,
    FormRoot,
    RouterLink,
    AuthCard,
    LabeledField,
    Notice,
    TextInput,
    ActionButton,
    Icon,
  ],
  templateUrl: './login-page.html',
})
export class LoginPage {
  private readonly auth = inject(AuthStore);
  private readonly router = inject(Router);

  private readonly model = signal<LoginModel>({ email: '', password: '' });
  protected readonly notice = signal<NoticeMessage | null>(null);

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
      // El back deja entrar a cualquier rol con el mismo login; el panel es solo del comercio.
      if (account.role !== 'merchant') {
        await firstValueFrom(this.auth.logout(null));
        this.notice.set({ kind: 'error', text: NOT_A_MERCHANT });
        return;
      }
      await this.router.navigateByUrl(MERCHANT_HOME_URL);
    } catch (error) {
      const { status, message } = error as Partial<ApiError>;
      this.notice.set({
        kind: 'error',
        text:
          status === 401
            ? INVALID_CREDENTIALS
            : (message ?? 'No pudimos ingresar. Inténtalo de nuevo.'),
      });
    }
  }
}
