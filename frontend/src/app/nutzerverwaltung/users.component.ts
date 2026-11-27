import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { AppUser, BlockingReservation, UsersService } from './users.service';

@Component({
  selector: 'app-users',
  imports: [FormsModule],
  template: `
    <section class="users">
      <h1>Nutzerverwaltung</h1>

      <section class="ci-section">
        <h2>Neuen Nutzer anlegen</h2>
        <form class="create-form" (ngSubmit)="createUser()">
          <label for="email">E-Mail</label>
          <input id="email" type="email" [(ngModel)]="newEmail" name="email" required />

          <label for="name">Name</label>
          <input id="name" type="text" [(ngModel)]="newName" name="name" required />

          <label class="checkbox-label">
            <input type="checkbox" [(ngModel)]="newIsAdmin" name="isAdmin" />
            Admin-Rechte
          </label>

          <button type="submit" class="ci-btn" [disabled]="creating()">
            {{ creating() ? 'Lege an...' : 'Nutzer anlegen' }}
          </button>
        </form>

        @if (createError()) {
          <p class="error">{{ createError() }}</p>
        }

        @if (createResult(); as result) {
          <div class="create-result" [class.create-result--warning]="!result.mailSent">
            <p>
              <strong>{{ result.user.name }}</strong> ({{ result.user.email }}) wurde angelegt.
            </p>
            @if (result.mailSent) {
              <p class="success">Das Passwort wurde per E-Mail zugestellt.</p>
            } @else {
              <p class="error">
                Die Zustellung der Willkommens-Mail ist fehlgeschlagen. Bitte teile das Passwort
                auf anderem Weg mit:
              </p>
              <p class="generated-password">{{ result.generatedPassword }}</p>
            }
          </div>
        }
      </section>

      <section class="ci-section">
        <h2>Bestehende Nutzer</h2>

        @if (deleteError()) {
          <p class="error">
            {{ deleteError() }}
            @if (blockingReservations().length > 0) {
              <span>
                Betroffene Reservierungen:
                @for (r of blockingReservations(); track r.spotId + r.date) {
                  <span class="blocking-entry">{{ r.spotId }} am {{ r.date }}</span>
                }
              </span>
            }
          </p>
        }

        @if (loading()) {
          <p>Laedt...</p>
        } @else {
          <div class="ci-scroll-x">
            <table class="ci-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>E-Mail</th>
                  <th>Rolle</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                @for (u of users(); track u.id) {
                  <tr>
                    <td>{{ u.name }}</td>
                    <td>{{ u.email }}</td>
                    <td>{{ u.isAdmin ? 'Admin' : 'Mitarbeitend' }}</td>
                    <td>
                      <button
                        type="button"
                        class="ci-btn"
                        [disabled]="deletingId() === u.id"
                        (click)="deleteUser(u)"
                      >
                        Löschen
                      </button>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </section>
    </section>
  `,
  styles: [
    `
      .users {
        display: flex;
        flex-direction: column;
        gap: 1.5rem;
        max-width: 720px;
        margin: 0 auto;
        font-family: var(--ci-font-body);
      }
      h1,
      h2 {
        font-family: var(--ci-font-heading);
        color: var(--ci-accent);
      }
      .ci-section {
        display: flex;
        flex-direction: column;
        gap: 0.75rem;
      }
      .create-form {
        display: flex;
        flex-direction: column;
        gap: 0.5rem;
        max-width: 360px;
      }
      .create-form label {
        font-family: var(--ci-font-heading);
      }
      .checkbox-label {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        font-family: var(--ci-font-heading);
      }
      .create-form input[type='email'],
      .create-form input[type='text'] {
        padding: 0.5rem;
        border: 1px solid var(--ci-border-strong);
        border-radius: var(--ci-radius);
        font-family: inherit;
      }
      .create-form input:focus-visible {
        outline: 2px solid var(--ci-accent);
        outline-offset: 1px;
        border-color: var(--ci-accent);
      }
      .error {
        color: var(--ci-red);
      }
      .success {
        color: var(--ci-green);
      }
      .create-result {
        border-left: 4px solid var(--ci-green);
        padding: 0.75rem 1rem;
        background: var(--ci-surface-soft, #f1f7fc);
      }
      .create-result--warning {
        border-left-color: var(--ci-red);
      }
      .generated-password {
        font-family: var(--ci-font-mono, monospace);
        font-size: 1.1rem;
        font-weight: 700;
        padding: 0.4rem 0.6rem;
        background: var(--ci-surface);
        border: 1px solid var(--ci-border-strong);
        display: inline-block;
      }
      .blocking-entry {
        display: block;
      }
    `,
  ],
})
export class UsersComponent implements OnInit {
  private readonly usersService = inject(UsersService);

  readonly users = signal<AppUser[]>([]);
  readonly loading = signal(false);

  readonly newEmail = signal('');
  readonly newName = signal('');
  readonly newIsAdmin = signal(false);
  readonly creating = signal(false);
  readonly createError = signal<string | null>(null);
  readonly createResult = signal<{
    user: AppUser;
    generatedPassword: string;
    mailSent: boolean;
  } | null>(null);

  readonly deletingId = signal<number | null>(null);
  readonly deleteError = signal<string | null>(null);
  readonly blockingReservations = signal<BlockingReservation[]>([]);

  ngOnInit(): void {
    this.load();
  }

  createUser(): void {
    if (!this.newEmail() || !this.newName()) {
      return;
    }
    this.creating.set(true);
    this.createError.set(null);
    this.createResult.set(null);

    this.usersService.createUser(this.newEmail(), this.newName(), this.newIsAdmin()).subscribe({
      next: (result) => {
        this.creating.set(false);
        this.createResult.set(result);
        this.newEmail.set('');
        this.newName.set('');
        this.newIsAdmin.set(false);
        this.load();
      },
      error: (err: HttpErrorResponse) => {
        this.creating.set(false);
        if (err.status === 409) {
          this.createError.set('Diese E-Mail-Adresse wird bereits verwendet.');
        } else {
          this.createError.set('Anlegen fehlgeschlagen.');
        }
      },
    });
  }

  deleteUser(user: AppUser): void {
    this.deleteError.set(null);
    this.blockingReservations.set([]);
    this.deletingId.set(user.id);

    this.usersService.deleteUser(user.id).subscribe({
      next: () => {
        this.deletingId.set(null);
        this.load();
      },
      error: (err: HttpErrorResponse) => {
        this.deletingId.set(null);
        if (err.status === 409) {
          this.deleteError.set(
            `${user.name} hat noch aktive oder zukünftige Reservierungen und kann nicht gelöscht werden.`
          );
          this.blockingReservations.set(err.error?.blockingReservations ?? []);
        } else if (err.status === 403 && err.error?.error === 'cannot delete your own account') {
          this.deleteError.set('Du kannst deinen eigenen Account nicht löschen.');
        } else if (err.status === 403) {
          this.deleteError.set('Der letzte verbleibende Admin-Account kann nicht gelöscht werden.');
        } else {
          this.deleteError.set('Löschen fehlgeschlagen.');
        }
      },
    });
  }

  private load(): void {
    this.loading.set(true);
    this.usersService.listUsers().subscribe({
      next: (users) => {
        this.users.set(users);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
      },
    });
  }
}
