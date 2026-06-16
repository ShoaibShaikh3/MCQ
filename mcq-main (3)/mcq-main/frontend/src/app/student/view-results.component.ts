import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { RouterLink } from '@angular/router';
import { Observable, catchError, finalize, of, startWith } from 'rxjs';

import { AuthService } from '../core/auth.service';
import { QuizService, StudentCompletedResultItem } from '../core/quiz.service';

@Component({
  selector: 'app-view-results',
  standalone: true,
  imports: [CommonModule, MatCardModule, MatButtonModule, RouterLink],
  template: `
    <div class="results-page">
      <div class="header">
        <h2>View Results</h2>
      </div>

      @if (results$ | async; as results) {
        @if (loading) {
          <p class="state-text">Loading completed exams...</p>
        } @else if (errorMessage) {
          <p class="state-text error">{{ errorMessage }}</p>
        } @else if (!results.length) {
          <p class="state-text">No completed exams yet.</p>
        } @else {
          <div class="result-grid">
            @for (item of results; track item.attempt_id) {
              <mat-card class="result-card">
                <mat-card-content>
                  <h3 class="title">{{ item.title }}</h3>
                  <p class="description">{{ truncateDescription(item.description) }}</p>
                  <p class="meta">Score: {{ item.score_obtained }} / {{ item.total_marks }}</p>
                  <p class="meta">Questions: {{ item.questions_count }}</p>
                  <p class="meta">Duration: {{ item.duration_minutes }} minutes</p>
                  <p class="meta">Status: {{ formatStatus(item.status) }}</p>
                  <p class="meta">Submitted: {{ formatSubmittedAt(item.submitted_at) }}</p>
                </mat-card-content>
                <mat-card-actions align="end">
                  <a mat-flat-button color="primary" [routerLink]="['/student/results', item.attempt_id]">
                    View Result
                  </a>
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
      .results-page {
        padding: 8px;
      }

      .header h2 {
        margin: 0 0 16px;
        font-weight: 700;
      }

      .result-grid {
        display: grid;
        gap: 14px;
        grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
      }

      .result-card {
        --mdc-elevated-card-container-shape: 0px;
        border-radius: 0 !important;
        border: 1px solid rgba(255, 255, 255, 0.14);
        background: linear-gradient(180deg, rgba(255, 255, 255, 0.07), rgba(255, 255, 255, 0.03));
      }

      .title {
        margin: 0 0 8px;
      }

      .description {
        margin: 0 0 10px;
        opacity: 0.9;
      }

      .meta {
        margin: 0;
        font-size: 0.9rem;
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
export class ViewResultsComponent implements OnInit {
  results$: Observable<StudentCompletedResultItem[]> = of([]);
  loading = false;
  errorMessage = '';

  constructor(
    private readonly authService: AuthService,
    private readonly quizService: QuizService,
  ) {}

  ngOnInit(): void {
    this.loadResults();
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

  private loadResults(): void {
    this.errorMessage = '';
    this.loading = true;

    const studentId = this.authService.getUserId();
    if (!studentId) {
      this.loading = false;
      this.errorMessage = 'Unable to resolve logged-in student.';
      this.results$ = of([]);
      return;
    }

    this.results$ = this.quizService.getCompletedResults(studentId).pipe(
      catchError(() => {
        this.errorMessage = 'Failed to load completed exam results.';
        return of([]);
      }),
      finalize(() => {
        this.loading = false;
      }),
      startWith([]),
    );
  }
}
