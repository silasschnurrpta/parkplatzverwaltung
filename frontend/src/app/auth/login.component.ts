import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from './auth.service';

@Component({
  selector: 'app-login',
  imports: [FormsModule],
  template: `
    <form class="login-form" (ngSubmit)="onSubmit()">
      <h2>Anmelden</h2>

      <label for="email">E-Mail</label>
      <input
        id="email"
        name="email"
        type="email"
        [(ngModel)]="email"
        required
        autocomplete="username"
      />

      <label for="password">Passwort</label>
      <input
        id="password"
        name="password"
        type="password"
        [(ngModel)]="password"
        required
        autocomplete="current-password"
      />

      <button type="submit" class="ci-btn" [disabled]="loading()">
        {{ loading() ? 'Anmeldung laeuft...' : 'Anmelden' }}
      </button>

      @if (error()) {
        <p class="error">{{ error() }}</p>
      }
    </form>
  `,
  styles: [
    `
      .login-form {
        display: flex;
        flex-direction: column;
        gap: 0.5rem;
        max-width: 320px;
        margin: 0 auto;
        font-family: var(--ci-font-body);
      }
      .login-form h2 {
        font-family: var(--ci-font-heading);
        color: var(--ci-accent);
      }
      label {
        font-family: var(--ci-font-heading);
      }
      input {
        padding: 0.5rem;
        border: 1px solid var(--ci-border-strong);
        border-radius: var(--ci-radius);
        font-family: inherit;
      }
      input:focus-visible {
        outline: 2px solid var(--ci-accent);
        outline-offset: 1px;
        border-color: var(--ci-accent);
      }
      .ci-btn {
        margin-top: 0.25rem;
      }
      .error {
        color: var(--ci-red);
      }
    `,
  ],
})
export class LoginComponent {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  email = '';
  password = '';
  loading = signal(false);
  error = signal<string | null>(null);

  onSubmit(): void {
    if (!this.email || !this.password) {
      return;
    }
    this.loading.set(true);
    this.error.set(null);

    this.authService.login(this.email, this.password).subscribe({
      next: () => {
        this.loading.set(false);
        this.router.navigateByUrl('/uebersicht');
      },
      error: () => {
        this.loading.set(false);
        this.error.set('Anmeldung fehlgeschlagen. E-Mail oder Passwort falsch.');
      },
    });
  }
}
