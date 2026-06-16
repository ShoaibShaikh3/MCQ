import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatTableModule } from '@angular/material/table';
import { Router } from '@angular/router';
import { Observable, catchError, finalize, of, startWith } from 'rxjs';

import { QuizService, TeacherReportStudentItem } from '../core/quiz.service';
import { MatButtonModule } from '@angular/material/button';

@Component({
  selector: 'app-manage-reports',
  standalone: true,
  imports: [CommonModule, MatButtonModule, MatCardModule, MatTableModule, MatMenuModule, MatIconModule],
  template: `
    <div class="page-wrap">
      <mat-card>
        <div class="header-row">
          <mat-card-title>Manage Reports</mat-card-title>
        </div>

        <mat-card-content>
          @if (students$ | async; as students) {
            @if (loading) {
              <p class="state-text">Loading students...</p>
            } @else if (errorMessage) {
              <p class="error">{{ errorMessage }}</p>
            } @else {
              <div class="table-wrap">
                <table mat-table [dataSource]="students" class="reports-table">
                  <ng-container matColumnDef="firstName">
                    <th mat-header-cell *matHeaderCellDef>First Name</th>
                    <td mat-cell *matCellDef="let student">{{ student.first_name || '-' }}</td>
                  </ng-container>

                  <ng-container matColumnDef="lastName">
                    <th mat-header-cell *matHeaderCellDef>Last Name</th>
                    <td mat-cell *matCellDef="let student">{{ student.last_name || '-' }}</td>
                  </ng-container>

                  <ng-container matColumnDef="email">
                    <th mat-header-cell *matHeaderCellDef>Email</th>
                    <td mat-cell *matCellDef="let student">{{ student.email || '-' }}</td>
                  </ng-container>

                  <ng-container matColumnDef="actions">
                    <th mat-header-cell *matHeaderCellDef class="action-header">Actions</th>
                    <td mat-cell *matCellDef="let student" class="action-cell">
                      <button
                        mat-icon-button
                        type="button"
                        class="action-trigger"
                        [matMenuTriggerFor]="actionsMenu"
                        [matMenuTriggerData]="{ student: student }"
                      >
                        <mat-icon>more_vert</mat-icon>
                      </button>
                      <mat-menu #actionsMenu="matMenu" xPosition="before">
                        <button mat-menu-item type="button" (click)="openReports(student.id)">Reports</button>
                      </mat-menu>
                    </td>
                  </ng-container>

                  <tr mat-header-row *matHeaderRowDef="displayedColumns"></tr>
                  <tr mat-row *matRowDef="let row; columns: displayedColumns"></tr>
                  <tr class="mat-row" *matNoDataRow>
                    <td class="mat-cell" [attr.colspan]="displayedColumns.length">
                      No students assigned to your quizzes yet.
                    </td>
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

      .reports-table {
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
export class ManageReportsComponent implements OnInit {
  displayedColumns: string[] = ['firstName', 'lastName', 'email', 'actions'];
  students$: Observable<TeacherReportStudentItem[]> = of([]);
  loading = false;
  errorMessage = '';

  constructor(
    private readonly quizService: QuizService,
    private readonly router: Router,
  ) {}

  ngOnInit(): void {
    this.loadStudents();
  }

  private loadStudents(): void {
    this.loading = true;
    this.errorMessage = '';

    this.students$ = this.quizService.getTeacherReportStudents().pipe(
      catchError(() => {
        this.errorMessage = 'Failed to load report students.';
        return of([]);
      }),
      finalize(() => {
        this.loading = false;
      }),
      startWith([]),
    );
  }

  openReports(studentId: number): void {
    this.router.navigate(['/teacher/manage-reports', studentId, 'quizzes']);
  }
}
