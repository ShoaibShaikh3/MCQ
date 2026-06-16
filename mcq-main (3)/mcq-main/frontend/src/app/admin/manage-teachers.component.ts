import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatTableModule } from '@angular/material/table';
import { Observable, catchError, of } from 'rxjs';

import { CreateTeacherDialogComponent } from './create-teacher-dialog.component';
import { CreateTeacherRequest, Teacher, TeachersService } from '../core/teachers.service';

@Component({
  selector: 'app-manage-teachers',
  standalone: true,
  imports: [CommonModule, MatCardModule, MatTableModule, MatButtonModule, MatDialogModule],
  template: `
    <div class="page-wrap">
      <mat-card>
        <div class="header-row">
          <mat-card-title>Manage Teachers</mat-card-title>
          <button
            mat-raised-button
            color="primary"
            type="button"
            class="add-new-btn"
            (click)="openCreateDialog()"
          >
            Add New
          </button>
        </div>

        <mat-card-content>
          @if (errorMessage) {
            <p class="error">{{ errorMessage }}</p>
          } @else {
            <div class="table-wrap">
              <table mat-table [dataSource]="(teachers$ | async) ?? []" class="teachers-table">
                <ng-container matColumnDef="id">
                  <th mat-header-cell *matHeaderCellDef>ID</th>
                  <td mat-cell *matCellDef="let teacher">{{ teacher.id }}</td>
                </ng-container>

                <ng-container matColumnDef="first_name">
                  <th mat-header-cell *matHeaderCellDef>First Name</th>
                  <td mat-cell *matCellDef="let teacher">{{ teacher.first_name || '-' }}</td>
                </ng-container>

                <ng-container matColumnDef="last_name">
                  <th mat-header-cell *matHeaderCellDef>Last Name</th>
                  <td mat-cell *matCellDef="let teacher">{{ teacher.last_name || '-' }}</td>
                </ng-container>

                <ng-container matColumnDef="username">
                  <th mat-header-cell *matHeaderCellDef>Username</th>
                  <td mat-cell *matCellDef="let teacher">{{ teacher.username }}</td>
                </ng-container>

                <ng-container matColumnDef="email">
                  <th mat-header-cell *matHeaderCellDef>Email</th>
                  <td mat-cell *matCellDef="let teacher">{{ teacher.email || '-' }}</td>
                </ng-container>

                <tr mat-header-row *matHeaderRowDef="displayedColumns"></tr>
                <tr mat-row *matRowDef="let row; columns: displayedColumns"></tr>
                <tr class="mat-row" *matNoDataRow>
                  <td class="mat-cell" [attr.colspan]="displayedColumns.length">No teachers found.</td>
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

      .teachers-table {
        width: 100%;
        min-width: 620px;
      }

      .error {
        color: #ff9db0;
        margin: 0;
      }
    `,
  ],
})
export class ManageTeachersComponent implements OnInit {
  displayedColumns: string[] = ['id', 'first_name', 'last_name', 'username', 'email'];
  teachers$: Observable<Teacher[]> = of([]);
  errorMessage = '';

  constructor(
    private readonly teachersService: TeachersService,
    private readonly dialog: MatDialog,
  ) {}

  ngOnInit(): void {
    this.loadTeachers();
  }

  openCreateDialog(): void {
    const dialogRef = this.dialog.open(CreateTeacherDialogComponent, {
      width: '500px',
      maxWidth: '92vw',
    });

    dialogRef.afterClosed().subscribe((payload: CreateTeacherRequest | undefined) => {
      if (!payload) {
        return;
      }

      this.teachersService.createTeacher(payload).subscribe({
        next: () => {
          this.errorMessage = '';
          this.loadTeachers();
        },
        error: () => {
          this.errorMessage = 'Failed to create teacher.';
        },
      });
    });
  }

  private loadTeachers(): void {
    this.errorMessage = '';
    this.teachers$ = this.teachersService.getTeachers().pipe(
      catchError(() => {
        this.errorMessage = 'Failed to load teachers.';
        return of([]);
      }),
    );
  }

}
