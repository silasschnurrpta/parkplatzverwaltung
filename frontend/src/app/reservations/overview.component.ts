import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { Spot, SpotsService } from './spots.service';
import { AuthService } from '../auth/auth.service';
import { canCancel as canCancelSpot, holderLabel as holderLabelForSpot } from './spot-view';

function todayIso(): string {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

@Component({
  selector: 'app-overview',
  imports: [FormsModule],
  template: `
    <section class="overview">
      <label for="date">Datum</label>
      <input
        id="date"
        type="date"
        [ngModel]="date()"
        (ngModelChange)="onDateChange($event)"
      />

      @if (error()) {
        <p class="error">{{ error() }}</p>
      }

      @if (loading()) {
        <p>Laedt...</p>
      } @else {
        <ul class="spot-list">
          @for (spot of spots(); track spot.id) {
            <li
              class="spot-card"
              [class.occupied]="spot.status === 'occupied'"
              [attr.data-spot]="spot.id"
            >
              <div class="spot-info">
                <strong>{{ spot.id }} · {{ spot.location }}</strong>
                @if (spot.note) {
                  <span class="note">{{ spot.note }}</span>
                }
                @if (spot.status === 'occupied') {
                  <span class="holder">{{ spotLabel(spot) }}</span>
                } @else {
                  <span class="free">Frei</span>
                }
              </div>

              <div class="spot-actions">
                @if (spot.status === 'free') {
                  <button
                    type="button"
                    class="ci-btn"
                    [disabled]="pendingId() === spot.id"
                    (click)="book(spot)"
                  >
                    Buchen
                  </button>
                } @else if (isCancelVisible(spot)) {
                  <button
                    type="button"
                    class="ci-btn"
                    [disabled]="pendingId() === spot.id"
                    (click)="cancel(spot)"
                  >
                    Stornieren
                  </button>
                }
              </div>
            </li>
          }
        </ul>
      }
    </section>
  `,
  styles: [
    `
      .overview {
        display: flex;
        flex-direction: column;
        gap: 0.75rem;
        max-width: 480px;
        margin: 0 auto;
        font-family: var(--ci-font-body);
      }
      label {
        font-family: var(--ci-font-heading);
      }
      input[type='date'] {
        padding: 0.5rem;
        border: 1px solid var(--ci-border-strong);
        border-radius: var(--ci-radius);
        font-family: inherit;
      }
      input[type='date']:focus-visible {
        outline: 2px solid var(--ci-accent);
        outline-offset: 1px;
        border-color: var(--ci-accent);
      }
      .spot-list {
        list-style: none;
        margin: 0;
        padding: 0;
        display: flex;
        flex-direction: column;
        gap: 0.5rem;
      }
      .spot-card {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 0.5rem;
        padding: 0.75rem;
        border: var(--ci-rule);
        border-left: 3px solid var(--ci-accent);
        border-radius: var(--ci-radius);
        background: var(--ci-surface);
      }
      .spot-card.occupied {
        border-left-color: var(--ci-red);
        background: color-mix(in srgb, var(--ci-red) 5%, var(--ci-surface));
      }
      .spot-info {
        display: flex;
        flex-direction: column;
        gap: 0.15rem;
        min-width: 0;
      }
      .note {
        color: var(--ci-text-muted);
        font-size: 0.85rem;
      }
      .free {
        color: var(--ci-green);
        font-size: 0.85rem;
        font-family: var(--ci-font-heading);
      }
      .holder {
        color: var(--ci-red);
        font-size: 0.85rem;
        font-family: var(--ci-font-heading);
      }
      .error {
        color: var(--ci-red);
      }
    `,
  ],
})
export class OverviewComponent implements OnInit {
  private readonly spotsService = inject(SpotsService);
  private readonly authService = inject(AuthService);

  readonly date = signal(todayIso());
  readonly spots = signal<Spot[]>([]);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly pendingId = signal<Spot['id'] | null>(null);

  ngOnInit(): void {
    this.load();
  }

  isCancelVisible(spot: Spot): boolean {
    return canCancelSpot(spot, this.authService.getUser());
  }

  spotLabel(spot: Spot): string {
    return holderLabelForSpot(spot);
  }

  onDateChange(value: string): void {
    this.date.set(value);
    this.load();
  }

  load(keepError = false): void {
    this.loading.set(true);
    if (!keepError) this.error.set(null);
    this.spotsService.getSpots(this.date()).subscribe({
      next: (spots) => {
        this.spots.set(spots);
        this.loading.set(false);
      },
      error: () => {
        this.error.set('Plaetze konnten nicht geladen werden.');
        this.loading.set(false);
      },
    });
  }

  book(spot: Spot): void {
    this.error.set(null);
    this.pendingId.set(spot.id);
    this.spotsService.reserve(spot.id, this.date()).subscribe({
      next: () => {
        this.pendingId.set(null);
        this.load();
      },
      error: (err: HttpErrorResponse) => {
        this.pendingId.set(null);
        if (err.status === 409) {
          this.error.set(`Platz ${spot.id} ist bereits belegt.`);
          this.load(true);
        } else {
          this.error.set('Buchung fehlgeschlagen.');
        }
      },
    });
  }

  cancel(spot: Spot): void {
    if (spot.reservationId === undefined) {
      return;
    }
    this.error.set(null);
    this.pendingId.set(spot.id);
    this.spotsService.cancel(spot.reservationId).subscribe({
      next: () => {
        this.pendingId.set(null);
        this.load();
      },
      error: (err: HttpErrorResponse) => {
        this.pendingId.set(null);
        if (err.status === 403) {
          this.error.set('Nur die eigene Reservierung kann storniert werden.');
        } else if (err.status === 404) {
          this.error.set('Reservierung nicht gefunden.');
          this.load(true);
        } else if (err.status === 409) {
          this.error.set('Diese Reservierung lässt sich nicht mehr stornieren.');
        } else {
          this.error.set('Stornieren fehlgeschlagen.');
        }
      },
    });
  }
}
