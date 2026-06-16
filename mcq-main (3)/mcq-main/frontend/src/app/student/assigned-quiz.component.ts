import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { RouterLink } from '@angular/router';
import { Observable, catchError, finalize, of, startWith } from 'rxjs';

import { AuthService } from '../core/auth.service';
import { AssignedQuizItem, QuizService } from '../core/quiz.service';

@Component({
  selector: 'app-assigned-quiz',
  standalone: true,
  imports: [CommonModule, MatCardModule, MatButtonModule, RouterLink],
  template: `
    <div class="assigned-page">
      <div class="header">
        <h2>Assigned Quiz</h2>
      </div>

      @if (quizzes$ | async; as quizzes) {
        @if (loading) {
          <p class="state-text">Loading assigned quizzes...</p>
        } @else if (errorMessage) {
          <p class="state-text error">{{ errorMessage }}</p>
        } @else if (!quizzes.length) {
          <p class="state-text">No quizzes assigned yet.</p>
        } @else {
          <div class="quiz-grid">
            @for (quiz of quizzes; track quiz.id) {
              <mat-card class="quiz-card">
                <mat-card-content>
                  <h3 class="quiz-title">{{ quiz.title }}</h3>
                  <p class="description">{{ truncateDescription(quiz.description) }}</p>
                  <p class="meta">Questions: {{ quiz.questions_count }}</p>
                  <p class="meta">Duration: {{ quiz.duration_minutes }} minutes</p>
                </mat-card-content>
                <mat-card-actions align="end">
                  <a mat-flat-button color="primary" [routerLink]="['/student/quiz', quiz.id, 'take']">Start</a>
                </mat-card-actions>
              </mat-card>
            }
          </div>
        }
      }
    </div>
  `,
  styles: [
    `
      .assigned-page {
        padding: 8px;
      }

      .header h2 {
        margin: 0 0 16px;
        font-weight: 700;
        letter-spacing: 0.01em;
      }

      .quiz-grid {
        display: grid;
        gap: 14px;
        grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
      }

      .quiz-card {
        --mdc-elevated-card-container-shape: 0px;
        border-radius: 0 !important;
        border: 1px solid rgba(255, 255, 255, 0.14);
        background: linear-gradient(180deg, rgba(255, 255, 255, 0.07), rgba(255, 255, 255, 0.03));
        display: flex;
        flex-direction: column;
        min-height: 210px;
      }

      .quiz-title {
        margin: 0 0 10px;
        font-size: 1.02rem;
        font-weight: 650;
      }

      .description {
        margin: 0 0 12px;
        opacity: 0.88;
        line-height: 1.45;
        min-height: 44px;
      }

      .meta {
        margin: 0;
        font-size: 0.9rem;
        font-weight: 600;
        color: #d8e4ff;
      }

      mat-card-actions {
        margin-top: auto;
        padding: 0 16px 14px;
      }

      .state-text {
        margin: 8px 0;
        opacity: 0.9;
      }

      .error {
        color: #ff9db0;
      }
    `,
  ],
})
export class AssignedQuizComponent implements OnInit {
  quizzes$: Observable<AssignedQuizItem[]> = of([]);
  loading = false;
  errorMessage = '';

  constructor(
    private readonly authService: AuthService,
    private readonly quizService: QuizService,
  ) {}

  ngOnInit(): void {
    this.loadAssignedQuizzes();
  }

  private loadAssignedQuizzes(): void {
    this.errorMessage = '';
    this.loading = true;

    const studentId = this.authService.getUserId();
    if (!studentId) {
      this.loading = false;
      this.errorMessage = 'Unable to resolve logged-in student.';
      this.quizzes$ = of([]);
      return;
    }

    this.quizzes$ = this.quizService.getAssignedQuizzes(studentId).pipe(
      catchError(() => {
        this.errorMessage = 'Failed to load assigned quizzes.';
        return of([]);
      }),
      finalize(() => {
        this.loading = false;
      }),
      startWith([]),
    );
  }

  truncateDescription(description: string | null): string {
    const value = description?.trim();
    if (!value) {
      return 'No description provided.';
    }

    const maxLength = 90;
    if (value.length <= maxLength) {
      return value;
    }

    return `${value.slice(0, maxLength)}...`;
  }
}
