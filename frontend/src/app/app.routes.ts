import { Routes } from '@angular/router';
import { RfpDashboardComponent } from './components/rfp-dashboard/rfp-dashboard.component';
import { RfpDetailComponent } from './components/rfp-detail/rfp-detail.component';
import { LibrarySearchComponent } from './components/library-search/library-search.component';
import { LoginComponent } from './components/login/login.component';
import { authGuard } from './guards/auth.guard';

export const routes: Routes = [
  { path: 'login', component: LoginComponent },
  { path: '', component: RfpDashboardComponent, canActivate: [authGuard] },
  { path: 'rfp/:id', component: RfpDetailComponent, canActivate: [authGuard] },
  { path: 'library', component: LibrarySearchComponent, canActivate: [authGuard] },
  { path: '**', redirectTo: '' },
];
