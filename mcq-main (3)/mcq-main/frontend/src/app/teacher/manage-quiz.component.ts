import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTableModule } from '@angular/material/table';
import { Router } from '@angular/router';
import { Observable, catchError, of } from 'rxjs';

import { AuthService } from '../core/auth.service';
import { GenerateQuizDraftResponse, QuizListItem, QuizService } from '../core/quiz.service';
import { AiQuizTitleDialogComponent } from './ai-quiz-title-dialog.component';
import { AssignQuizDialogComponent } from './assign-quiz-dialog.component';
import { QuizWizardComponent } from './quiz-wizard.component';

@Component({
  selector: 'app-manage-quiz',
  standalone: true,
  imports: [
    CommonModule,
    MatCardModule,
    MatTableModule,
    MatButtonModule,
    MatDialogModule,
    MatMenuModule,
    MatIconModule,
    MatProgressSpinnerModule,
  ],
  template: `
    <div class="page-wrap">
      <mat-card>
        <div class="header-row">
          <mat-card-title>Manage Quiz</mat-card-title>
          <div class="header-actions">
            <button
              mat-raised-button
              color="primary"
              type="button"
              class="add-new-btn"
              (click)="openQuizWizard()"
            >
              Add New
            </button>
            <button
              mat-stroked-button
              color="primary"
              type="button"
              class="add-new-ai-btn"
              (click)="openQuizWizardWithAI()"
              [disabled]="isGeneratingAi()"
            >
              @if (isGeneratingAi()) {
                Generating...
              } @else {
                Add New With AI
              }
            </button>
          </div>
        </div>

        @if (aiErrorMessage) {
          <p class="error ai-error">{{ aiErrorMessage }}</p>
        }

        <mat-card-content>
          @if (errorMessage) {
            <p class="error">{{ errorMessage }}</p>
          } @else {
            <div class="table-wrap">
              <table mat-table [dataSource]="(quizzes$ | async) ?? []" class="quiz-table">
                <ng-container matColumnDef="title">
                  <th mat-header-cell *matHeaderCellDef>Title</th>
                  <td mat-cell *matCellDef="let quiz">{{ quiz.title }}</td>
                </ng-container>

                <ng-container matColumnDef="description">
                  <th mat-header-cell *matHeaderCellDef>Description</th>
                  <td mat-cell *matCellDef="let quiz">{{ truncateDescription(quiz.description) }}</td>
                </ng-container>

                <ng-container matColumnDef="questionsCount">
                  <th mat-header-cell *matHeaderCellDef>Questions Count</th>
                  <td mat-cell *matCellDef="let quiz">{{ quiz.questionsCount }}</td>
                </ng-container>

                <ng-container matColumnDef="actions">
                  <th mat-header-cell *matHeaderCellDef class="action-header">Actions</th>
                  <td mat-cell *matCellDef="let quiz" class="action-cell">
                    <button
                      mat-icon-button
                      type="button"
                      class="action-trigger"
                      [matMenuTriggerFor]="actionsMenu"
                      [matMenuTriggerData]="{ quiz: quiz }"
                    >
                      <mat-icon>more_vert</mat-icon>
                    </button>
                    <mat-menu #actionsMenu="matMenu" xPosition="before">
                      <button mat-menu-item type="button" (click)="openEditQuizWizard(quiz)">Edit</button>
                      <button mat-menu-item type="button" (click)="deleteQuiz(quiz)">Delete</button>
                      <button mat-menu-item type="button" (click)="openAssignDialog(quiz)">Assign</button>
                    </mat-menu>
                  </td>
                </ng-container>

                <tr mat-header-row *matHeaderRowDef="displayedColumns"></tr>
                <tr mat-row *matRowDef="let row; columns: displayedColumns"></tr>
                <tr class="mat-row" *matNoDataRow>
                  <td class="mat-cell" [attr.colspan]="displayedColumns.length">No quizzes found.</td>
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
        position: relative;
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

      .header-actions {
        display: flex;
        align-items: center;
        gap: 8px;
      }

      .quiz-table {
        width: 100%;
        min-width: 520px;
      }

      .error {
        color: #ff9db0;
        margin: 0;
      }

      .ai-error {
        padding: 0 16px;
      }

      .ai-overlay {
        position: fixed;
        inset: 0;
        background: rgba(0, 0, 0, 0.42);
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 1000;
      }

      .ai-overlay-card {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 12px;
        padding: 20px 24px;
        border-radius: 10px;
        background: #1f2430;
        box-shadow: 0 8px 28px rgba(0, 0, 0, 0.3);
      }

      .ai-overlay-card p {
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
export class ManageQuizComponent implements OnInit {
  displayedColumns: string[] = ['title', 'description', 'questionsCount', 'actions'];
  quizzes$: Observable<QuizListItem[]> = of([]);
  errorMessage = '';
  aiErrorMessage = '';
  readonly isGeneratingAi = signal(false);

  constructor(
    private readonly authService: AuthService,
    private readonly quizService: QuizService,
    private readonly dialog: MatDialog,
    private readonly router: Router,
  ) {}

  ngOnInit(): void {
    this.loadQuizzes();
  }

  openQuizWizard(draft?: GenerateQuizDraftResponse): void {
    const dialogRef = this.dialog.open(QuizWizardComponent, {
      width: '980px',
      maxWidth: '96vw',
      disableClose: true,
      data: draft ? { draft } : null,
    });

    dialogRef.afterClosed().subscribe((created: boolean | undefined) => {
      if (created) {
        this.loadQuizzes();
      }
    });
  }

  openEditQuizWizard(quiz: QuizListItem): void {
    const dialogRef = this.dialog.open(QuizWizardComponent, {
      width: '980px',
      maxWidth: '96vw',
      disableClose: true,
      data: { editQuiz: quiz },
    });

    dialogRef.afterClosed().subscribe((updated: boolean | undefined) => {
      if (updated) {
        this.loadQuizzes();
      }
    });
  }

  openQuizWizardWithAI(): void {
    const dialogRef = this.dialog.open(AiQuizTitleDialogComponent, {
      width: '520px',
      maxWidth: '96vw',
      disableClose: true,
    });

    dialogRef.afterClosed().subscribe((topic: string | undefined) => {
      if (!topic) {
        return;
      }
      this.generateQuizWithAI(topic);
    });
  }

  openAssignDialog(quiz: QuizListItem): void {
    this.dialog.open(AssignQuizDialogComponent, {
      width: '680px',
      maxWidth: '96vw',
      data: {
        quizId: quiz.id,
        quizTitle: quiz.title,
      },
    });
  }

  openStatus(quiz: QuizListItem): void {
    this.router.navigate(['/teacher/quizzes', quiz.id, 'status']);
  }

  deleteQuiz(quiz: QuizListItem): void {
    const confirmed = window.confirm(
      `Delete quiz \"${quiz.title}\"?\n\nThis will permanently remove the quiz, all questions, assignments, and attempts.`,
    );
    if (!confirmed) {
      return;
    }

    this.errorMessage = '';
    this.quizService.deleteQuiz(quiz.id).subscribe({
      next: () => {
        this.loadQuizzes();
      },
      error: () => {
        this.errorMessage = 'Failed to delete quiz.';
      },
    });
  }

  private loadQuizzes(): void {
    this.errorMessage = '';
    const username = this.authService.getUsername();
    if (!username) {
      this.errorMessage = 'Unable to resolve logged-in teacher.';
      this.quizzes$ = of([]);
      return;
    }

    this.quizzes$ = this.quizService.getMyQuizzes(username).pipe(
      catchError(() => {
        this.errorMessage = 'Failed to load quizzes.';
        return of([]);
      }),
    );
  }

  truncateDescription(description: string | null): string {
    if (!description) {
      return '-';
    }

    const maxLength = 80;
    if (description.length <= maxLength) {
      return description;
    }

    return `${description.slice(0, maxLength)}...`;
  }

  private generateQuizWithAI(topic: string): void {
    this.aiErrorMessage = '';
    this.isGeneratingAi.set(true);

    this.quizService.generateQuizDraft(topic).subscribe({
      next: (draft) => {
        this.isGeneratingAi.set(false);
        this.openQuizWizard(draft);
      },
      error: (error: HttpErrorResponse) => {
        this.isGeneratingAi.set(false);
        const detail = error?.error?.detail;
        this.aiErrorMessage =
          typeof detail === 'string' && detail.trim().length > 0
            ? detail
            : 'Failed to generate quiz draft. Please try again.';
      },
    });
  }
}
