import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterOutlet } from '@angular/router';
import { AuthService } from './auth/auth.service';
import { PtaLogoComponent } from './shared/pta-logo.component';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, PtaLogoComponent],
  template: `
    <header class="app-header">
      <div class="app-header__brand">
        <app-pta-logo [invert]="true" />
        <h1>Stellplatzverwaltung Mannheim</h1>
      </div>

      @if (authService.isLoggedIn()) {
        <nav class="app-nav">
          @if (authService.isAdmin()) {
            <a routerLink="/uebersicht">Übersicht</a>
            <a routerLink="/reporting">Reporting</a>
            <a routerLink="/nutzerverwaltung">Nutzerverwaltung</a>
          }
          <span class="app-nav__user">{{ authService.getUser()?.name }}</span>
          <button type="button" class="ci-btn app-nav__logout" (click)="logout()">
            Abmelden
          </button>
        </nav>
      }
    </header>
    <main class="app-main">
      <router-outlet />
    </main>
  `,
  styles: [
    `
      .app-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 1rem;
        padding: 0.75rem 1rem;
        background: var(--ci-blue-dark, #004676);
        color: var(--ci-text-invert, #fff);
      }
      .app-header__brand {
        display: flex;
        align-items: center;
        gap: 0.75rem;
      }
      .app-header__brand app-pta-logo {
        --ci-logo-size: 2.25rem;
      }
      .app-header h1 {
        margin: 0;
        font-size: 1.1rem;
        font-family: var(--ci-font-heading, inherit);
      }
      .app-nav {
        display: flex;
        align-items: center;
        gap: 1rem;
      }
      .app-nav a {
        color: var(--ci-text-invert, #fff);
        text-decoration: none;
        font-family: var(--ci-font-heading, inherit);
        font-weight: 700;
      }
      .app-nav a:hover {
        text-decoration: underline;
      }
      .app-nav__logout {
        background: transparent;
        border: 2px solid #fff;
        padding: 0.4em 0.9em;
      }
      .app-nav__logout:hover:not(:disabled) {
        background: rgba(255, 255, 255, 0.15);
      }
      .app-main {
        padding: 1rem;
      }
    `,
  ],
})
export class App {
  protected readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  logout(): void {
    this.authService.logout();
    this.router.navigateByUrl('/login');
  }
}
