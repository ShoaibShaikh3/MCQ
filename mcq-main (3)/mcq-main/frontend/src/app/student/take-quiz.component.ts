import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatRadioChange, MatRadioModule } from '@angular/material/radio';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTabsModule } from '@angular/material/tabs';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Observable, Subscription, catchError, finalize, interval, of, tap } from 'rxjs';

import {
  AttemptQuestionItem,
  AttemptResultResponse,
  QuizService,
  StartQuizAttemptResponse,
} from '../core/quiz.service';

@Component({
  selector: 'app-take-quiz',
  standalone: true,
  imports: [
    CommonModule,
    MatCardModule,
    MatButtonModule,
    MatRadioModule,
    MatProgressSpinnerModule,
    MatTabsModule,
    MatSnackBarModule,
    RouterLink,
  ],
  template: `
    <div class="take-page">
      <div class="page-header">
        <h2>Take Quiz</h2>
        <a mat-stroked-button routerLink="/student/assigned-quiz">Back to Assigned Quiz</a>
      </div>

      @if (attempt$ | async; as attempt) {
        @if (loading) {
          <div class="loading-wrap">
            <mat-spinner diameter="34"></mat-spinner>
            <p>Loading quiz...</p>
          </div>
        } @else if (errorMessage) {
          <mat-card class="state-card error-card">
            <mat-card-content>{{ errorMessage }}</mat-card-content>
          </mat-card>
        } @else if (result) {
          <mat-card class="result-card">
            <mat-card-header>
              <mat-card-title>Quiz Submitted</mat-card-title>
            </mat-card-header>
            <mat-card-content>
              <p class="success-text">{{ submitSuccessMessage }}</p>
              <p><strong>Score:</strong> {{ result.score_obtained }} / {{ result.total_marks }}</p>
              <p><strong>Status:</strong> {{ result.status }}</p>
            </mat-card-content>
            <mat-card-actions align="end">
              <a mat-flat-button color="primary" routerLink="/student/assigned-quiz">Done</a>
            </mat-card-actions>
          </mat-card>
        } @else if (attempt) {
          <mat-card class="quiz-head">
            <mat-card-content>
              <h3>{{ attempt.title }}</h3>
              <p class="quiz-desc">{{ attempt.description || 'No description provided.' }}</p>
              <p class="quiz-meta">
                Time Left: <strong>{{ formatSeconds(remainingSeconds) }}</strong>
              </p>
              <p class="quiz-meta">
                Question: <strong>{{ currentQuestionNumber }} / {{ attempt.questions.length }}</strong>
              </p>
              <p class="quiz-meta">
                Answered: <strong>{{ answeredCount }} / {{ attempt.questions.length }}</strong>
              </p>
            </mat-card-content>
          </mat-card>

          <mat-tab-group
            class="question-tabs"
            [selectedIndex]="selectedTabIndex"
            (selectedIndexChange)="onTabChange($event)"
          >
            @for (question of attempt.questions; track question.id) {
              <mat-tab [label]="'Q' + ($index + 1)">
                <mat-card class="question-card">
                  <mat-card-content>
                    <div class="question-head">
                      <h4>Q{{ $index + 1 }}. {{ question.question_text }}</h4>
                      <span>{{ question.marks }} marks</span>
                    </div>

                    <mat-radio-group
                      class="answers"
                      [value]="selectedAnswers[question.id]"
                      (change)="onAnswerChange(question, $event)"
                    >
                      @for (option of question.options; track option.id) {
                        <mat-radio-button [value]="option.id">
                          {{ option.answer_text }}
                        </mat-radio-button>
                      }
                    </mat-radio-group>
                  </mat-card-content>
                </mat-card>
              </mat-tab>
            }
          </mat-tab-group>

          @if (submitErrorMessage) {
            <p class="submit-error">{{ submitErrorMessage }}</p>
          }

          <div class="actions">
            <button mat-flat-button color="primary" type="button" [disabled]="submitting" (click)="submitQuiz()">
              {{ submitting ? 'Submitting...' : 'Submit Quiz' }}
            </button>
          </div>
        }
      }
    </div>
  `,
  styles: [
    `
      .take-page {
        padding: 8px;
      }

      .page-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        margin-bottom: 14px;
      }

      .page-header h2 {
        margin: 0;
        font-weight: 700;
      }

      .loading-wrap {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 10px;
        min-height: 180px;
      }

      .state-card,
      .result-card,
      .quiz-head,
      .question-card {
        --mdc-elevated-card-container-shape: 0px;
        border-radius: 0 !important;
      }

      .error-card {
        border: 1px solid rgba(255, 112, 145, 0.45);
      }

      .quiz-head {
        margin-bottom: 14px;
      }

      .quiz-desc {
        margin: 6px 0 8px;
        opacity: 0.88;
      }

      .quiz-meta {
        margin: 0;
      }

      .question-tabs {
        display: block;
      }

      .question-card {
        margin-top: 10px;
      }

      .question-head {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        gap: 10px;
      }

      .question-head h4 {
        margin: 0 0 10px;
        font-size: 1rem;
      }

      .question-head span {
        font-size: 0.86rem;
        opacity: 0.85;
      }

      .answers {
        display: grid;
        gap: 8px;
      }

      .submit-error {
        color: #ff9db0;
        margin: 12px 2px 0;
      }

      .success-text {
        color: #78d08b;
        font-weight: 600;
      }

      .actions {
        margin-top: 14px;
        display: flex;
        justify-content: flex-end;
      }
    `,
  ],
})
export class TakeQuizComponent implements OnInit, OnDestroy {
  loading = false;
  submitting = false;
  errorMessage = '';
  submitErrorMessage = '';
  attempt$: Observable<StartQuizAttemptResponse | null> = of(null);
  attempt: StartQuizAttemptResponse | null = null;
  result: AttemptResultResponse | null = null;
  submitSuccessMessage = '';
  remainingSeconds = 0;
  selectedTabIndex = 0;
  selectedAnswers: Record<number, number> = {};

  private timerSub: Subscription | null = null;

  constructor(
    private readonly route: ActivatedRoute,
    private readonly quizService: QuizService,
    private readonly snackBar: MatSnackBar,
  ) {}

  ngOnInit(): void {
    this.loadQuiz();
  }

  ngOnDestroy(): void {
    this.stopTimer();
  }

  onAnswerChange(question: AttemptQuestionItem, event: MatRadioChange): void {
    if (!this.attempt || this.submitting) {
      return;
    }

    const optionId = Number(event.value);
    if (!optionId) {
      return;
    }

    this.selectedAnswers[question.id] = optionId;
    this.quizService.saveAttemptAnswer(this.attempt.attempt_id, question.id, optionId).subscribe({
      error: (error: HttpErrorResponse) => {
        this.submitErrorMessage = this.getErrorMessage(error, 'Failed to save answer.');
      },
    });
  }

  onTabChange(index: number): void {
    this.selectedTabIndex = index;
  }

  get currentQuestionNumber(): number {
    if (!this.attempt?.questions.length) {
      return 0;
    }
    return Math.min(this.selectedTabIndex + 1, this.attempt.questions.length);
  }

  get answeredCount(): number {
    return Object.keys(this.selectedAnswers).length;
  }

  submitQuiz(): void {
    if (!this.attempt || this.submitting) {
      return;
    }

    this.submitting = true;
    this.submitErrorMessage = '';

    this.quizService.submitAttempt(this.attempt.attempt_id).subscribe({
      next: (result) => {
        this.result = result;
        this.submitSuccessMessage = 'Quiz submitted successfully.';
        this.snackBar.open(this.submitSuccessMessage, 'Dismiss', {
          duration: 3000,
        });
        this.stopTimer();
        this.submitting = false;
      },
      error: (error: HttpErrorResponse) => {
        this.submitErrorMessage = this.getErrorMessage(error, 'Failed to submit quiz.');
        this.submitting = false;
      },
    });
  }

  formatSeconds(totalSeconds: number): string {
    const value = Math.max(totalSeconds, 0);
    const minutes = Math.floor(value / 60);
    const seconds = value % 60;
    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }

  private loadQuiz(): void {
    const quizId = Number(this.route.snapshot.paramMap.get('quizId'));
    if (!Number.isFinite(quizId) || quizId <= 0) {
      this.errorMessage = 'Invalid quiz id.';
      return;
    }

    this.loading = true;
    this.errorMessage = '';
    this.attempt$ = this.quizService.startQuiz(quizId).pipe(
      tap((attempt) => {
        this.attempt = attempt;
        this.selectedTabIndex = 0;
        this.remainingSeconds = attempt.remaining_seconds;
        this.startTimer();
      }),
      catchError((error: HttpErrorResponse) => {
        this.errorMessage = this.getErrorMessage(error, 'Failed to load quiz.');
        return of(null);
      }),
      finalize(() => {
        this.loading = false;
      }),
    );
  }

  private startTimer(): void {
    this.stopTimer();

    this.timerSub = interval(1000).subscribe(() => {
      this.remainingSeconds = Math.max(this.remainingSeconds - 1, 0);
      if (this.remainingSeconds === 0 && !this.submitting && !this.result) {
        this.submitQuiz();
      }
    });
  }

  private stopTimer(): void {
    if (this.timerSub) {
      this.timerSub.unsubscribe();
      this.timerSub = null;
    }
  }

  private getErrorMessage(error: HttpErrorResponse, fallback: string): string {
    return (error.error?.detail as string | undefined) || fallback;
  }
}
