import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatTableModule } from '@angular/material/table';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Observable, catchError, finalize, of } from 'rxjs';

import { QuizService, TeacherAttemptDetailResponse } from '../core/quiz.service';

@Component({
  selector: 'app-quiz-attempt-details',
  standalone: true,
  imports: [CommonModule, MatCardModule, MatTableModule, MatButtonModule, RouterLink],
  template: `
    <div class="page-wrap">
      <mat-card>
        <div class="header-row">
          <mat-card-title>Attempt Details</mat-card-title>
          <a mat-stroked-button [routerLink]="backRoute">Back</a>
        </div>

        <mat-card-content>
          @if (details$ | async; as details) {
            @if (loading) {
              <p class="state-text">Loading attempt details...</p>
            } @else if (errorMessage) {
              <p class="error">{{ errorMessage }}</p>
            } @else if (details) {
              <div class="summary-grid">
                <p><strong>Student:</strong> {{ getStudentName(details) }}</p>
                <p><strong>Email:</strong> {{ details.email || '-' }}</p>
                <p><strong>Status:</strong> {{ formatStatus(details.status) }}</p>
                <p><strong>Score:</strong> {{ details.score_obtained ?? 0 }} / {{ details.total_marks ?? 0 }}</p>
              </div>

              <div class="table-wrap">
                <table mat-table [dataSource]="details.questions" class="details-table">
                  <ng-container matColumnDef="questionText">
                    <th mat-header-cell *matHeaderCellDef>Question</th>
                    <td mat-cell *matCellDef="let row">{{ row.question_text }}</td>
                  </ng-container>

                  <ng-container matColumnDef="selectedAnswer">
                    <th mat-header-cell *matHeaderCellDef>Selected Answer</th>
                    <td mat-cell *matCellDef="let row">{{ row.selected_answer || '-' }}</td>
                  </ng-container>

                  <ng-container matColumnDef="correctAnswer">
                    <th mat-header-cell *matHeaderCellDef>Correct Answer</th>
                    <td mat-cell *matCellDef="let row">{{ row.correct_answer || '-' }}</td>
                  </ng-container>

                  <ng-container matColumnDef="isCorrect">
                    <th mat-header-cell *matHeaderCellDef>Correct?</th>
                    <td mat-cell *matCellDef="let row">{{ row.is_correct ? 'Yes' : 'No' }}</td>
                  </ng-container>

                  <ng-container matColumnDef="marks">
                    <th mat-header-cell *matHeaderCellDef>Marks</th>
                    <td mat-cell *matCellDef="let row">{{ row.marks_awarded }} / {{ row.max_marks }}</td>
                  </ng-container>

                  <tr mat-header-row *matHeaderRowDef="displayedColumns"></tr>
                  <tr mat-row *matRowDef="let row; columns: displayedColumns"></tr>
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

      .summary-grid {
        margin-top: 10px;
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
        gap: 8px 14px;
      }

      .summary-grid p {
        margin: 0;
      }

      .table-wrap {
        overflow: auto;
        margin-top: 14px;
      }

      .details-table {
        width: 100%;
        min-width: 920px;
      }

      .state-text {
        margin: 0;
        opacity: 0.9;
      }

      .error {
        color: #ff9db0;
        margin: 0;
      }
    `,
  ],
})
export class QuizAttemptDetailsComponent implements OnInit {
  displayedColumns: string[] = ['questionText', 'selectedAnswer', 'correctAnswer', 'isCorrect', 'marks'];
  details$: Observable<TeacherAttemptDetailResponse | null> = of(null);
  loading = false;
  errorMessage = '';
  backRoute = '/teacher/manage-quiz';

  constructor(
    private readonly route: ActivatedRoute,
    private readonly quizService: QuizService,
  ) {}

  ngOnInit(): void {
    this.loadDetails();
  }

  getStudentName(details: TeacherAttemptDetailResponse): string {
    const firstName = details.first_name?.trim() ?? '';
    const lastName = details.last_name?.trim() ?? '';
    const fullName = `${firstName} ${lastName}`.trim();
    return fullName || `Student #${details.student_id}`;
  }

  formatStatus(status: string): string {
    return status
      .split('_')
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  }

  private loadDetails(): void {
    const quizId = Number(this.route.snapshot.paramMap.get('quizId'));
    const studentId = Number(this.route.snapshot.paramMap.get('studentId'));
    if (!Number.isFinite(quizId) || quizId <= 0 || !Number.isFinite(studentId) || studentId <= 0) {
      this.errorMessage = 'Invalid quiz or student id.';
      this.details$ = of(null);
      return;
    }

    this.backRoute = `/teacher/manage-reports/${studentId}/quizzes`;
    this.loading = true;
    this.errorMessage = '';

    this.details$ = this.quizService.getTeacherAttemptDetails(quizId, studentId).pipe(
      catchError(() => {
        this.errorMessage = 'Failed to load attempt details.';
        return of(null);
      }),
      finalize(() => {
        this.loading = false;
      }),
    );
  }
}
