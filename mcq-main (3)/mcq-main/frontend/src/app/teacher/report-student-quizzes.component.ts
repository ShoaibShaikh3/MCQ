import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Observable, catchError, finalize, of } from 'rxjs';

import { QuizService, TeacherReportStudentQuizItem } from '../core/quiz.service';

@Component({
  selector: 'app-report-student-quizzes',
  standalone: true,
  imports: [CommonModule, MatCardModule, MatButtonModule, RouterLink],
  template: `
    <div class="page-wrap">
      <div class="header-row">
        <h2>Student Quiz Reports</h2>
        <a mat-stroked-button routerLink="/teacher/manage-reports">Back</a>
      </div>

      @if (quizzes$ | async; as quizzes) {
        @if (loading) {
          <p class="state-text">Loading quizzes...</p>
        } @else if (errorMessage) {
          <p class="error">{{ errorMessage }}</p>
        } @else if (!quizzes.length) {
          <p class="state-text">No assigned quizzes found for this student.</p>
        } @else {
          <div class="cards-grid">
            @for (quiz of quizzes; track quiz.quiz_id) {
              <mat-card
                class="report-card"
                [class.clickable]="isAttempted(quiz)"
                [class.disabled]="!isAttempted(quiz)"
                [attr.role]="isAttempted(quiz) ? 'button' : null"
                [attr.tabindex]="isAttempted(quiz) ? 0 : null"
                (click)="openAttemptDetails(quiz)"
                (keydown.enter)="openAttemptDetails(quiz)"
              >
                <mat-card-content>
                  <h3 class="quiz-title">{{ quiz.title }}</h3>
                  <p class="description">{{ truncateDescription(quiz.description) }}</p>
                  <p class="meta">Questions: {{ quiz.questions_count }}</p>
                  <p class="meta">Status: {{ formatStatus(quiz.attempted_status) }}</p>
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
      .page-wrap {
        padding: 8px;
      }

      .header-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        margin-bottom: 12px;
      }

      .header-row h2 {
        margin: 0;
        font-weight: 700;
        letter-spacing: 0.01em;
      }

      .cards-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
        gap: 14px;
      }

      .report-card {
        --mdc-elevated-card-container-shape: 0px;
        border-radius: 0 !important;
        border: 1px solid rgba(255, 255, 255, 0.14);
        background: linear-gradient(180deg, rgba(255, 255, 255, 0.07), rgba(255, 255, 255, 0.03));
        display: flex;
        flex-direction: column;
        min-height: 210px;
      }

      .report-card.clickable {
        cursor: pointer;
      }

      .report-card.clickable:hover {
        border-color: rgba(126, 184, 255, 0.55);
      }

      .report-card.disabled {
        opacity: 0.82;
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
export class ReportStudentQuizzesComponent implements OnInit {
  quizzes$: Observable<TeacherReportStudentQuizItem[]> = of([]);
  loading = false;
  errorMessage = '';
  private studentId: number | null = null;

  constructor(
    private readonly route: ActivatedRoute,
    private readonly router: Router,
    private readonly quizService: QuizService,
  ) {}

  ngOnInit(): void {
    this.loadQuizzes();
  }

  formatStatus(value: TeacherReportStudentQuizItem['attempted_status']): string {
    return value === 'attempted' ? 'Attempted' : 'Not Attempted';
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

  private loadQuizzes(): void {
    const studentId = Number(this.route.snapshot.paramMap.get('studentId'));
    if (!Number.isFinite(studentId) || studentId <= 0) {
      this.errorMessage = 'Invalid student id.';
      this.quizzes$ = of([]);
      return;
    }
    this.studentId = studentId;

    this.loading = true;
    this.errorMessage = '';

    this.quizzes$ = this.quizService.getTeacherReportStudentQuizzes(studentId).pipe(
      catchError(() => {
        this.errorMessage = 'Failed to load student quizzes.';
        return of([]);
      }),
      finalize(() => {
        this.loading = false;
      }),
    );
  }

  isAttempted(quiz: TeacherReportStudentQuizItem): boolean {
    return quiz.attempted_status === 'attempted';
  }

  openAttemptDetails(quiz: TeacherReportStudentQuizItem): void {
    if (!this.isAttempted(quiz) || !this.studentId) {
      return;
    }

    this.router.navigate(['/teacher/quizzes', quiz.quiz_id, 'students', this.studentId, 'attempt-details']);
  }
}
