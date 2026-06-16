import { Component } from '@angular/core';
import { MatCardModule } from '@angular/material/card';

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [MatCardModule],
  template: `
    <div class="dashboard-page">
      <mat-card>
        <mat-card-title>Admin Dashboard</mat-card-title>
        <mat-card-content>Welcome, Admin.</mat-card-content>
      </mat-card>
    </div>
  `,
  styles: [
    `
      .dashboard-page {
        display: grid;
        place-items: center;
        padding: 24px;
      }

      mat-card {
        width: 100%;
        max-width: 720px;
      }
    `,
  ],
})
export class AdminDashboardComponent {}
