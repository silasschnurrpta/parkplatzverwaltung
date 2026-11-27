import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ReportingService, ReportResult } from './reporting.service';

function toIso(d: Date): string {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function currentMonthRange(): { from: string; to: string } {
  const now = new Date();
  const from = new Date(now.getFullYear(), now.getMonth(), 1);
  const to = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  return { from: toIso(from), to: toIso(to) };
}

interface ChartBar {
  spotId: string;
  occupiedDays: number;
  x: number;
  y: number;
  height: number;
}

@Component({
  selector: 'app-reporting',
  imports: [FormsModule],
  template: `
    <section class="reporting">
      <h1>Reporting</h1>

      <div class="range-picker">
        <div>
          <label for="from">Von</label>
          <input id="from" type="date" [ngModel]="from()" (ngModelChange)="onFromChange($event)" />
        </div>
        <div>
          <label for="to">Bis</label>
          <input id="to" type="date" [ngModel]="to()" (ngModelChange)="onToChange($event)" />
        </div>
      </div>

      @if (error()) {
        <p class="error">{{ error() }}</p>
      }

      @if (loading()) {
        <p>Laedt...</p>
      } @else if (report(); as r) {
        <section class="ci-section">
          <h2>Belegung je Stellplatz</h2>
          <div class="ci-scroll-x">
            <table class="ci-table">
              <thead>
                <tr>
                  <th>Platz</th>
                  <th>Standort</th>
                  <th class="ci-num">Belegte Tage</th>
                </tr>
              </thead>
              <tbody>
                @for (row of r.occupancyBySpot; track row.spotId) {
                  <tr>
                    <td>{{ row.spotId }}</td>
                    <td>{{ row.location }}</td>
                    <td class="ci-num">{{ row.occupiedDays }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          <svg
            class="ci-chart"
            [attr.viewBox]="'0 0 ' + chartWidth() + ' ' + (maxBarHeight + 30)"
            role="img"
            aria-label="Balkendiagramm: belegte Tage je Stellplatz im gewaehlten Zeitraum"
          >
            <line
              class="ci-chart__axis"
              x1="0"
              [attr.y1]="maxBarHeight"
              [attr.x2]="chartWidth()"
              [attr.y2]="maxBarHeight"
            />
            @for (bar of chartBars(); track bar.spotId) {
              <rect
                class="ci-chart__bar ci-s1"
                [attr.x]="bar.x"
                [attr.y]="bar.y"
                [attr.width]="barWidth"
                [attr.height]="bar.height"
              >
                <title>{{ bar.spotId }}: {{ bar.occupiedDays }} Tage</title>
              </rect>
              <text
                class="ci-chart__label"
                [attr.x]="bar.x + barWidth / 2"
                [attr.y]="maxBarHeight + 16"
                text-anchor="middle"
              >
                {{ bar.spotId }}
              </text>
            }
          </svg>
        </section>

        <section class="ci-section">
          <h2>Reservierungshistorie je Mitarbeiter</h2>
          <div class="ci-scroll-x">
            <table class="ci-table">
              <thead>
                <tr>
                  <th>Datum</th>
                  <th>Mitarbeiter</th>
                  <th>Platz</th>
                  <th>Standort</th>
                </tr>
              </thead>
              <tbody>
                @for (entry of r.reservationHistory; track entry.reservationId) {
                  <tr>
                    <td>{{ entry.date }}</td>
                    <td>{{ entry.userName }}</td>
                    <td>{{ entry.spotId }}</td>
                    <td>{{ entry.location }}</td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="4">Keine Reservierungen im gewaehlten Zeitraum.</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </section>

        <section class="ci-section">
          <h2>Storno-Statistik</h2>
          <div class="ci-kpi-row">
            <div class="ci-kpi">
              <div class="ci-kpi__value">{{ r.cancellations.count }}</div>
              <div class="ci-kpi__label">Stornierungen im Zeitraum</div>
            </div>
          </div>
        </section>

        <section class="ci-section">
          <h2>Auslastung nach Standort</h2>
          <div class="ci-scroll-x">
            <table class="ci-table">
              <thead>
                <tr>
                  <th>Standort</th>
                  <th class="ci-num">Belegte Tage</th>
                  <th>Vergleich</th>
                </tr>
              </thead>
              <tbody>
                @for (row of r.occupancyByLocation; track row.location) {
                  <tr>
                    <td>{{ row.location }}</td>
                    <td class="ci-num">{{ row.occupiedDays }}</td>
                    <td>
                      <div class="ci-meter">
                        <div
                          class="ci-meter__fill"
                          [style.--ci-value.%]="locationMeterPercent(row.occupiedDays)"
                        ></div>
                      </div>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </section>
      }
    </section>
  `,
  styles: [
    `
      .reporting {
        display: flex;
        flex-direction: column;
        gap: 1.25rem;
        max-width: 760px;
        margin: 0 auto;
        font-family: var(--ci-font-body);
      }
      h1,
      h2 {
        font-family: var(--ci-font-heading);
        color: var(--ci-accent);
      }
      .range-picker {
        display: flex;
        gap: 1rem;
        flex-wrap: wrap;
      }
      .range-picker label {
        display: block;
        font-family: var(--ci-font-heading);
        margin-bottom: 0.25rem;
      }
      .range-picker input {
        padding: 0.5rem;
        border: 1px solid var(--ci-border-strong);
        border-radius: var(--ci-radius);
        font-family: inherit;
      }
      .error {
        color: var(--ci-red);
      }
      .ci-section {
        display: flex;
        flex-direction: column;
        gap: 0.75rem;
      }
    `,
  ],
})
export class ReportingComponent implements OnInit {
  private readonly reportingService = inject(ReportingService);

  private readonly initialRange = currentMonthRange();
  readonly from = signal(this.initialRange.from);
  readonly to = signal(this.initialRange.to);
  readonly report = signal<ReportResult | null>(null);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  private latestRequestId = 0;

  readonly barWidth = 36;
  readonly barGap = 16;
  readonly maxBarHeight = 120;

  readonly chartWidth = computed(
    () => (this.report()?.occupancyBySpot.length ?? 0) * (this.barWidth + this.barGap)
  );

  readonly chartBars = computed<ChartBar[]>(() => {
    const data = this.report()?.occupancyBySpot ?? [];
    const max = Math.max(1, ...data.map((d) => d.occupiedDays));
    return data.map((d, i) => {
      const height = Math.round((d.occupiedDays / max) * this.maxBarHeight);
      return {
        spotId: d.spotId,
        occupiedDays: d.occupiedDays,
        x: i * (this.barWidth + this.barGap),
        y: this.maxBarHeight - height,
        height,
      };
    });
  });

  ngOnInit(): void {
    this.load();
  }

  onFromChange(value: string): void {
    this.from.set(value);
    this.load();
  }

  onToChange(value: string): void {
    this.to.set(value);
    this.load();
  }

  locationMeterPercent(occupiedDays: number): number {
    const values = this.report()?.occupancyByLocation.map((l) => l.occupiedDays) ?? [];
    const max = Math.max(1, ...values);
    return Math.round((occupiedDays / max) * 100);
  }

  private load(): void {
    this.loading.set(true);
    this.error.set(null);
    // Zwei Zeitraum-Felder aendern sich oft kurz nacheinander (from, dann to);
    // das darf keine veraltete Antwort ueber eine neuere gewinnen lassen.
    const requestId = ++this.latestRequestId;
    this.reportingService.getReport(this.from(), this.to()).subscribe({
      next: (result) => {
        if (requestId !== this.latestRequestId) return;
        this.report.set(result);
        this.error.set(null);
        this.loading.set(false);
      },
      error: () => {
        if (requestId !== this.latestRequestId) return;
        this.error.set('Reporting-Daten konnten nicht geladen werden.');
        this.loading.set(false);
      },
    });
  }
}
