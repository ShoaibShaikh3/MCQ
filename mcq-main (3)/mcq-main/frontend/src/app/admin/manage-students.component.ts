import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatTableModule } from '@angular/material/table';
import { Observable, catchError, of } from 'rxjs';

import { Student, StudentsService } from '../core/students.service';

@Component({
  selector: 'app-manage-students',
  standalone: true,
  imports: [CommonModule, MatCardModule, MatTableModule, MatMenuModule, MatIconModule, MatButtonModule],
  template: `
    <div class="page-wrap">
      <mat-card>
        <div class="header-row">
          <mat-card-title>Manage Students</mat-card-title>
        </div>

        <mat-card-content>
          @if (errorMessage) {
            <p class="error">{{ errorMessage }}</p>
          } @else {
            <div class="table-wrap">
              <table mat-table [dataSource]="(students$ | async) ?? []" class="students-table">
                <ng-container matColumnDef="first_name">
                  <th mat-header-cell *matHeaderCellDef>First Name</th>
                  <td mat-cell *matCellDef="let student">{{ student.first_name || '-' }}</td>
                </ng-container>

                <ng-container matColumnDef="last_name">
                  <th mat-header-cell *matHeaderCellDef>Last Name</th>
                  <td mat-cell *matCellDef="let student">{{ student.last_name || '-' }}</td>
                </ng-container>

                <ng-container matColumnDef="email">
                  <th mat-header-cell *matHeaderCellDef>Email</th>
                  <td mat-cell *matCellDef="let student">{{ student.email || '-' }}</td>
                </ng-container>

                <ng-container matColumnDef="username">
                  <th mat-header-cell *matHeaderCellDef>Username</th>
                  <td mat-cell *matCellDef="let student">{{ student.username }}</td>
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
                      <button mat-menu-item type="button" (click)="deleteStudent(student)">Delete</button>
                    </mat-menu>
                  </td>
                </ng-container>

                <tr mat-header-row *matHeaderRowDef="displayedColumns"></tr>
                <tr mat-row *matRowDef="let row; columns: displayedColumns"></tr>
                <tr class="mat-row" *matNoDataRow>
                  <td class="mat-cell" [attr.colspan]="displayedColumns.length">No students found.</td>
                </tr>
              </table>
            </div>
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

      mat-card {
        width: 100%;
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

      .students-table {
        width: 100%;
        min-width: 720px;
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
export class ManageStudentsComponent implements OnInit {
  displayedColumns: string[] = ['first_name', 'last_name', 'email', 'username', 'actions'];
  students$: Observable<Student[]> = of([]);
  errorMessage = '';

  constructor(private readonly studentsService: StudentsService) {}

  ngOnInit(): void {
    this.loadStudents();
  }

  private loadStudents(): void {
    this.errorMessage = '';
    this.students$ = this.studentsService.getStudents().pipe(
      catchError(() => {
        this.errorMessage = 'Failed to load students.';
        return of([]);
      }),
    );
  }

  deleteStudent(student: Student): void {
    const target = student.username;
    const confirmed = window.confirm(
      `Delete student "${target}"?\n\nThis will permanently delete the user and all their scores.`,
    );
    if (!confirmed) {
      return;
    }

    this.studentsService.deleteStudent(student.id).subscribe({
      next: () => {
        this.errorMessage = '';
        this.loadStudents();
      },
      error: () => {
        this.errorMessage = 'Failed to delete student.';
      },
    });
  }
}
