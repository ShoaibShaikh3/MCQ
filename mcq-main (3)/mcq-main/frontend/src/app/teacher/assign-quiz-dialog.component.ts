import { CommonModule } from '@angular/common';
import { Component, Inject, OnInit } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatListModule } from '@angular/material/list';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Observable, catchError, finalize, of, startWith } from 'rxjs';

import { QuizService, StudentListItem } from '../core/quiz.service';

interface AssignQuizDialogData {
  quizId: number;
  quizTitle: string;
}

@Component({
  selector: 'app-assign-quiz-dialog',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatDialogModule,
    MatButtonModule,
    MatListModule,
    MatProgressSpinnerModule,
  ],
  template: `
    <h2 mat-dialog-title>Assign Quiz</h2>

    <mat-dialog-content>
      <p class="subtitle">Select students for: <strong>{{ data.quizTitle }}</strong></p>
      {{ loading }}
      @if (students$ | async; as students) {
        @if (loading) {
          <div class="state-wrap">
            <mat-spinner diameter="32"></mat-spinner>
          </div>
        } @else if (errorMessage) {
          <p class="error">{{ errorMessage }}</p>
        } @else if (!students.length) {
          <p class="empty">No registered students found.</p>
        } @else {
          <mat-selection-list [formControl]="selectedStudentIds" [multiple]="true">
            @for (student of students; track student.id) {
              <mat-list-option [value]="student.id">
                <div class="student-row">
                  <div class="student-name">{{ getStudentDisplayName(student) }}</div>
                  <div class="student-meta">{{ student.email || student.username }}</div>
                </div>
              </mat-list-option>
            }
          </mat-selection-list>
        }
      }

      @if (assignErrorMessage) {
        <p class="error">{{ assignErrorMessage }}</p>
      }
    </mat-dialog-content>

    <mat-dialog-actions align="end">
      <button mat-button type="button" (click)="close()" [disabled]="assigning">Cancel</button>
      <button
        mat-raised-button
        color="primary"
        type="button"
        (click)="assign()"
        [disabled]="loading || assigning || selectedCount === 0"
      >
        @if (assigning) {
          Assigning...
        } @else {
          Assign
        }
      </button>
    </mat-dialog-actions>
  `,
  styles: [
    `
      .subtitle {
        margin: 0 0 12px;
        color: #c6d0de;
      }

      .student-row {
        display: flex;
        flex-direction: column;
      }

      .student-name {
        font-weight: 500;
      }

      .student-meta {
        font-size: 12px;
        opacity: 0.78;
      }

      .error {
        color: #ff9db0;
        margin: 8px 0 0;
      }

      .empty {
        margin: 8px 0;
        opacity: 0.85;
      }

      .state-wrap {
        min-height: 96px;
        display: flex;
        align-items: center;
        justify-content: center;
      }
    `,
  ],
})
export class AssignQuizDialogComponent implements OnInit {
  students$: Observable<StudentListItem[]> = of([]);
  selectedStudentIds = new FormControl<number[]>([], { nonNullable: true });
  loading = false;
  assigning = false;
  errorMessage = '';
  assignErrorMessage = '';

  constructor(
    @Inject(MAT_DIALOG_DATA) readonly data: AssignQuizDialogData,
    private readonly quizService: QuizService,
    private readonly dialogRef: MatDialogRef<AssignQuizDialogComponent>,
  ) {}

  ngOnInit(): void {
    this.loadStudents();
  }

  get selectedCount(): number {
    return this.selectedStudentIds.value.length;
  }

  close(): void {
    this.dialogRef.close(false);
  }

  assign(): void {
    this.assignErrorMessage = '';
    const selectedIds = this.selectedStudentIds.value;
    if (!selectedIds.length) {
      return;
    }

    this.assigning = true;
    this.quizService.assignQuiz(this.data.quizId, selectedIds).subscribe({
      next: () => {
        this.dialogRef.close(true);
      },
      error: () => {
        this.assigning = false;
        this.assignErrorMessage = 'Failed to assign quiz. Please try again.';
      },
    });
  }

  getStudentDisplayName(student: StudentListItem): string {
    const firstName = student.first_name?.trim() ?? '';
    const lastName = student.last_name?.trim() ?? '';
    const fullName = `${firstName} ${lastName}`.trim();
    return fullName || student.username;
  }

  private loadStudents(): void {
    this.loading = true;
    this.errorMessage = '';
    this.students$ = this.quizService.getRegisteredStudents().pipe(
      catchError(() => {
        this.errorMessage = 'Failed to load students.';
        return of([]);
      }),
      finalize(() => {
        this.loading = false;
      }),
      startWith([]),
    );
  }
}
