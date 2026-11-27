import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export interface OccupancyBySpot {
  spotId: string;
  location: string;
  occupiedDays: number;
}

export interface ReservationHistoryEntry {
  reservationId: number;
  spotId: string;
  location: string;
  userId: number;
  userName: string;
  date: string;
}

export interface OccupancyByLocation {
  location: string;
  occupiedDays: number;
}

export interface ReportResult {
  range: { from: string; to: string };
  occupancyBySpot: OccupancyBySpot[];
  reservationHistory: ReservationHistoryEntry[];
  cancellations: { count: number };
  occupancyByLocation: OccupancyByLocation[];
}

@Injectable({ providedIn: 'root' })
export class ReportingService {
  private readonly http = inject(HttpClient);

  getReport(from: string, to: string): Observable<ReportResult> {
    const params = new HttpParams().set('from', from).set('to', to);
    return this.http.get<ReportResult>(`${environment.apiUrl}/api/reports`, { params });
  }
}
