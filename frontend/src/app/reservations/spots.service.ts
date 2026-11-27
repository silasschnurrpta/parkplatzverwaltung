import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export interface Spot {
  id: number | string;
  location: string;
  note?: string | null;
  status: 'free' | 'occupied';
  reservationId?: number | string;
  holderName?: string;
  isOwnReservation?: boolean;
}

export interface ReservationResponse {
  id: number | string;
  spotId: number | string;
  date: string;
}

@Injectable({ providedIn: 'root' })
export class SpotsService {
  private readonly http = inject(HttpClient);

  getSpots(date: string): Observable<Spot[]> {
    const params = new HttpParams().set('date', date);
    return this.http.get<Spot[]>(`${environment.apiUrl}/api/spots`, { params });
  }

  reserve(spotId: Spot['id'], date: string): Observable<ReservationResponse> {
    return this.http.post<ReservationResponse>(`${environment.apiUrl}/api/reservations`, {
      spotId,
      date,
    });
  }

  cancel(reservationId: NonNullable<Spot['reservationId']>): Observable<void> {
    return this.http.delete<void>(`${environment.apiUrl}/api/reservations/${reservationId}`);
  }
}
