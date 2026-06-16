import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { MatCardModule } from '@angular/material/card';
import { Observable, catchError, finalize, forkJoin, map, of, switchMap } from 'rxjs';

import { AuthService } from '../core/auth.service';
import { QuizAssignmentStatusItem, QuizService, TeacherReportStudentItem } from '../core/quiz.service';

interface TeacherDashboardStats {
  quizzesCreated: number;
  questionsCreated: number;
  assignedStudents: number;
  attemptedAssignments: number;
  pendingAssignments: number;
}

@Component({
  selector: 'app-teacher-dashboard',
  standalone: true,
  imports: [CommonModule, MatCardModule],
  template: `
    <div class="dashboard-page">
      <div class="header">
        <h2>Welcome</h2>
        <p>Quick overview of your quiz activity.</p>
      </div>

      @if (stats$ | async; as stats) {
        @if (loading) {
          <p class="state-text">Loading dashboard stats...</p>
        } @else if (errorMessage) {
          <p class="state-text error">{{ errorMessage }}</p>
        } @else {
          <div class="stats-grid">
            <mat-card class="stat-card">
              <mat-card-content>
                <p class="label">Quizzes Created</p>
                <p class="value">{{ stats.quizzesCreated }}</p>
              </mat-card-content>
            </mat-card>

            <mat-card class="stat-card">
              <mat-card-content>
                <p class="label">Questions Created</p>
                <p class="value">{{ stats.questionsCreated }}</p>
              </mat-card-content>
            </mat-card>

            <mat-card class="stat-card">
              <mat-card-content>
                <p class="label">Assigned Students</p>
                <p class="value">{{ stats.assignedStudents }}</p>
              </mat-card-content>
            </mat-card>

            <mat-card class="stat-card">
              <mat-card-content>
                <p class="label">Attempted Assignments</p>
                <p class="value">{{ stats.attemptedAssignments }}</p>
              </mat-card-content>
            </mat-card>

            <mat-card class="stat-card">
              <mat-card-content>
                <p class="label">Pending Assignments</p>
                <p class="value">{{ stats.pendingAssignments }}</p>
              </mat-card-content>
            </mat-card>
          </div>
        }
      }
    </div>
  `,
  styles: [
    `
      .dashboard-page {
        padding: 8px;
      }

      .header {
        margin-bottom: 16px;
      }

      .header h2 {
        margin: 0 0 6px;
        font-weight: 700;
        letter-spacing: 0.01em;
      }

      .header p {
        margin: 0;
        opacity: 0.84;
      }

      .stats-grid {
        display: grid;
        gap: 14px;
        grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
      }

      .stat-card {
        --mdc-elevated-card-container-shape: 0px;
        border-radius: 0 !important;
        border: 1px solid rgba(255, 255, 255, 0.14);
        background: linear-gradient(180deg, rgba(255, 255, 255, 0.07), rgba(255, 255, 255, 0.03));
      }

      .label {
        margin: 0 0 10px;
        font-size: 0.86rem;
        opacity: 0.82;
        letter-spacing: 0.03em;
        text-transform: uppercase;
      }

      .value {
        margin: 0;
        font-size: 1.9rem;
        font-weight: 700;
        line-height: 1;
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
export class TeacherDashboardComponent implements OnInit {
  stats$: Observable<TeacherDashboardStats> = of(this.emptyStats());
  loading = false;
  errorMessage = '';

  constructor(
    private readonly authService: AuthService,
    private readonly quizService: QuizService,
  ) {}

  ngOnInit(): void {
    this.loadStats();
  }

  private loadStats(): void {
    const username = this.authService.getUsername();
    if (!username) {
      this.errorMessage = 'Unable to resolve logged-in teacher.';
      this.stats$ = of(this.emptyStats());
      return;
    }

    this.loading = true;
    this.errorMessage = '';

    this.stats$ = this.quizService.getMyQuizzes(username).pipe(
      switchMap((quizzes) => {
        const baseStats: TeacherDashboardStats = {
          quizzesCreated: quizzes.length,
          questionsCreated: quizzes.reduce((sum, quiz) => sum + quiz.questionsCount, 0),
          assignedStudents: 0,
          attemptedAssignments: 0,
          pendingAssignments: 0,
        };

        const reportStudents$ = this.quizService.getTeacherReportStudents().pipe(
          catchError(() => of([] as TeacherReportStudentItem[])),
        );

        const assignmentStatuses$ =
          quizzes.length > 0
            ? forkJoin(
                quizzes.map((quiz) =>
                  this.quizService.getQuizStatus(quiz.id).pipe(
                    catchError(() => of([] as QuizAssignmentStatusItem[])),
                  ),
                ),
              )
            : of([] as QuizAssignmentStatusItem[][]);

        return forkJoin({
          reportStudents: reportStudents$,
          assignmentStatuses: assignmentStatuses$,
        }).pipe(
          map(({ reportStudents, assignmentStatuses }) => {
            let attemptedAssignments = 0;
            let pendingAssignments = 0;

            for (const statuses of assignmentStatuses) {
              for (const status of statuses) {
                if (status.status === 'attempted') {
                  attemptedAssignments += 1;
                } else {
                  pendingAssignments += 1;
                }
              }
            }

            return {
              ...baseStats,
              assignedStudents: reportStudents.length,
              attemptedAssignments,
              pendingAssignments,
            };
          }),
        );
      }),
      catchError(() => {
        this.errorMessage = 'Failed to load dashboard stats.';
        return of(this.emptyStats());
      }),
      finalize(() => {
        this.loading = false;
      }),
    );
  }

  private emptyStats(): TeacherDashboardStats {
    return {
      quizzesCreated: 0,
      questionsCreated: 0,
      assignedStudents: 0,
      attemptedAssignments: 0,
      pendingAssignments: 0,
    };
  }
}
