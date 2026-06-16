import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Observable, catchError, of } from 'rxjs';

import { QuizService, StudentAttemptDetailResponse } from '../core/quiz.service';

@Component({
  selector: 'app-result-details',
  standalone: true,
  imports: [CommonModule, MatCardModule, MatButtonModule, RouterLink],
  template: `
    <div class="details-page">
      <div class="header-row">
        <h2>Result Details</h2>
        <a mat-stroked-button routerLink="/student/results">Back to Results</a>
      </div>

      @if (details$ | async; as details) {
        @if (errorMessage) {
          <p class="state-text error">{{ errorMessage }}</p>
        } @else if (!details) {
          <p class="state-text">No result details found.</p>
        } @else {
          <mat-card class="summary-card">
            <mat-card-content>
              <h3>{{ details.title }}</h3>
              <p>{{ details.description || 'No description provided.' }}</p>
              <p><strong>Score:</strong> {{ details.score_obtained }} / {{ details.total_marks }}</p>
              <p><strong>Status:</strong> {{ formatStatus(details.status) }}</p>
              <p><strong>Submitted:</strong> {{ formatSubmittedAt(details.submitted_at) }}</p>
            </mat-card-content>
          </mat-card>

          <div class="question-list">
            @for (question of details.questions; track question.question_id) {
              <mat-card class="question-card">
                <mat-card-content>
                  <p class="question-title">{{ question.question_text }}</p>
                  <p><strong>Your Answer:</strong> {{ question.selected_answer || 'Not answered' }}</p>
                  <p><strong>Correct Answer:</strong> {{ question.correct_answer || '-' }}</p>
                  <p>
                    <strong>Result:</strong>
                    <span [class.correct]="question.is_correct" [class.incorrect]="!question.is_correct">
                      {{ question.is_correct ? 'Correct' : 'Incorrect' }}
                    </span>
                  </p>
                  <p><strong>Marks:</strong> {{ question.marks_awarded }} / {{ question.max_marks }}</p>
                </mat-card-content>
              </mat-card>
            }
          </div>
        }
      }
    </div>
  `,
  styles: [
    `
      .details-page {
        padding: 8px;
      }

      .header-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        margin-bottom: 14px;
      }

      .header-row h2 {
        margin: 0;
      }

      .summary-card,
      .question-card {
        --mdc-elevated-card-container-shape: 0px;
        border-radius: 0 !important;
      }

      .summary-card {
        margin-bottom: 14px;
      }

      .question-list {
        display: grid;
        gap: 12px;
      }

      .question-title {
        font-weight: 600;
        margin-top: 0;
      }

      .correct {
        color: #78d08b;
      }

      .incorrect {
        color: #ff9db0;
      }

      .state-text {
        margin: 8px 0;
      }

      .error {
        color: #ff9db0;
      }
    `,
  ],
})
export class ResultDetailsComponent implements OnInit {
  details$: Observable<StudentAttemptDetailResponse | null> = of(null);
  errorMessage = '';

  constructor(
    private readonly route: ActivatedRoute,
    private readonly quizService: QuizService,
  ) {}

  ngOnInit(): void {
    const attemptId = Number(this.route.snapshot.paramMap.get('attemptId'));
    if (!Number.isFinite(attemptId) || attemptId <= 0) {
      this.errorMessage = 'Invalid attempt id.';
      return;
    }

    this.details$ = this.quizService.getStudentAttemptDetails(attemptId).pipe(
      catchError((error: HttpErrorResponse) => {
        this.errorMessage = (error.error?.detail as string | undefined) || 'Failed to load result details.';
        return of(null);
      }),
    );
  }

  formatStatus(status: string): string {
    return status === 'auto_submitted'
      ? 'Auto Submitted'
      : status
          .split('_')
          .map((token) => token.charAt(0).toUpperCase() + token.slice(1))
          .join(' ');
  }

  formatSubmittedAt(value: string | null): string {
    if (!value) {
      return '-';
    }
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      return value;
    }
    return date.toLocaleString();
  }
}
