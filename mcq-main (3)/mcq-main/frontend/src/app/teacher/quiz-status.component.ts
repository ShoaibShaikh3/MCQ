import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatTableModule } from '@angular/material/table';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Observable, catchError, finalize, of, startWith } from 'rxjs';

import { QuizAssignmentStatusItem, QuizService } from '../core/quiz.service';

@Component({
  selector: 'app-quiz-status',
  standalone: true,
  imports: [
    CommonModule,
    MatCardModule,
    MatTableModule,
    MatButtonModule,
    MatMenuModule,
    MatIconModule,
    RouterLink,
  ],
  template: `
    <div class="page-wrap">
      <mat-card>
        <div class="header-row">
          <mat-card-title>Quiz Status</mat-card-title>
          <a mat-stroked-button routerLink="/teacher/manage-quiz">Back</a>
        </div>

        <mat-card-content>
          @if (statusRows$ | async; as statusRows) {
            @if (loading) {
              <p class="state-text">Loading status...</p>
            } @else if (errorMessage) {
              <p class="error">{{ errorMessage }}</p>
            } @else {
              <div class="table-wrap">
                <table mat-table [dataSource]="statusRows" class="status-table">
                  <ng-container matColumnDef="firstName">
                    <th mat-header-cell *matHeaderCellDef>First Name</th>
                    <td mat-cell *matCellDef="let row">{{ row.first_name || '-' }}</td>
                  </ng-container>

                  <ng-container matColumnDef="lastName">
                    <th mat-header-cell *matHeaderCellDef>Last Name</th>
                    <td mat-cell *matCellDef="let row">{{ row.last_name || '-' }}</td>
                  </ng-container>

                  <ng-container matColumnDef="email">
                    <th mat-header-cell *matHeaderCellDef>Email</th>
                    <td mat-cell *matCellDef="let row">{{ row.email || '-' }}</td>
                  </ng-container>

                  <ng-container matColumnDef="status">
                    <th mat-header-cell *matHeaderCellDef>Status</th>
                    <td mat-cell *matCellDef="let row">{{ formatStatus(row.status) }}</td>
                  </ng-container>

                  <ng-container matColumnDef="action">
                    <th mat-header-cell *matHeaderCellDef class="action-header">Action</th>
                    <td mat-cell *matCellDef="let row" class="action-cell">
                      <button mat-icon-button type="button" class="action-trigger" [matMenuTriggerFor]="actionMenu">
                        <mat-icon>more_vert</mat-icon>
                      </button>
                      <mat-menu #actionMenu="matMenu" xPosition="before">
                        <button
                          mat-menu-item
                          type="button"
                          [disabled]="row.status !== 'attempted'"
                          (click)="openDetails(row.student_id)"
                        >
                          Details
                        </button>
                      </mat-menu>
                    </td>
                  </ng-container>

                  <tr mat-header-row *matHeaderRowDef="displayedColumns"></tr>
                  <tr mat-row *matRowDef="let row; columns: displayedColumns"></tr>
                  <tr class="mat-row" *matNoDataRow>
                    <td class="mat-cell" [attr.colspan]="displayedColumns.length">No assigned students found.</td>
                  </tr>
                </table>
              </div>
            }
          }
        </mat-card-content>
      </mat-card>
    </div>
  `,
  styles: [
    `
      .page-wrap {
        padding: 8px;
      }

      .header-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 16px 16px 0;
      }

      .table-wrap {
        overflow: auto;
        margin-top: 12px;
      }

      .status-table {
        width: 100%;
        min-width: 640px;
      }

      .state-text {
        margin: 0;
        opacity: 0.9;
      }

      .error {
        color: #ff9db0;
        margin: 0;
      }

      .action-header {
        width: 84px;
        text-align: center;
      }

      .action-cell {
        width: 84px;
        text-align: center;
      }

      .action-trigger {
        width: 36px;
        height: 36px;
        line-height: 36px;
      }

    `,
  ],
})
export class QuizStatusComponent implements OnInit {
  displayedColumns: string[] = ['firstName', 'lastName', 'email', 'status', 'action'];
  statusRows$: Observable<QuizAssignmentStatusItem[]> = of([]);
  loading = false;
  errorMessage = '';
  private quizId = 0;

  constructor(
    private readonly route: ActivatedRoute,
    private readonly quizService: QuizService,
    private readonly router: Router,
  ) {}

  ngOnInit(): void {
    this.loadStatus();
  }

  formatStatus(status: QuizAssignmentStatusItem['status']): string {
    return status === 'attempted' ? 'Attempted' : 'Not Attempted';
  }

  openDetails(studentId: number): void {
    if (!this.quizId) {
      return;
    }
    this.router.navigate(['/teacher/quizzes', this.quizId, 'students', studentId, 'attempt-details']);
  }

  private loadStatus(): void {
    this.quizId = Number(this.route.snapshot.paramMap.get('quizId'));
    if (!Number.isFinite(this.quizId) || this.quizId <= 0) {
      this.errorMessage = 'Invalid quiz id.';
      this.statusRows$ = of([]);
      return;
    }

    this.loading = true;
    this.errorMessage = '';

    this.statusRows$ = this.quizService.getQuizStatus(this.quizId).pipe(
      catchError(() => {
        this.errorMessage = 'Failed to load quiz status.';
        return of([]);
      }),
      finalize(() => {
        this.loading = false;
      }),
      startWith([]),
    );
  }
}
