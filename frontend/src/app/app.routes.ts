import { Routes } from '@angular/router';
import { LoginComponent } from './auth/login.component';
import { OverviewComponent } from './reservations/overview.component';
import { ReportingComponent } from './reporting/reporting.component';
import { UsersComponent } from './nutzerverwaltung/users.component';
import { authGuard, adminGuard } from './auth/auth.guard';

export const routes: Routes = [
  { path: '', redirectTo: 'uebersicht', pathMatch: 'full' },
  { path: 'login', component: LoginComponent },
  { path: 'uebersicht', component: OverviewComponent, canActivate: [authGuard] },
  { path: 'reporting', component: ReportingComponent, canActivate: [adminGuard] },
  { path: 'nutzerverwaltung', component: UsersComponent, canActivate: [adminGuard] },
  { path: '**', redirectTo: 'uebersicht' },
];
