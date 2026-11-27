import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export interface AppUser {
  id: number;
  email: string;
  name: string;
  isAdmin: boolean;
}

export interface CreateUserResponse {
  user: AppUser;
  generatedPassword: string;
  mailSent: boolean;
}

export interface BlockingReservation {
  spotId: string;
  date: string;
}

@Injectable({ providedIn: 'root' })
export class UsersService {
  private readonly http = inject(HttpClient);

  listUsers(): Observable<AppUser[]> {
    return this.http.get<AppUser[]>(`${environment.apiUrl}/api/users`);
  }

  createUser(email: string, name: string, isAdmin: boolean): Observable<CreateUserResponse> {
    return this.http.post<CreateUserResponse>(`${environment.apiUrl}/api/users`, {
      email,
      name,
      isAdmin,
    });
  }

  deleteUser(id: number): Observable<void> {
    return this.http.delete<void>(`${environment.apiUrl}/api/users/${id}`);
  }
}
