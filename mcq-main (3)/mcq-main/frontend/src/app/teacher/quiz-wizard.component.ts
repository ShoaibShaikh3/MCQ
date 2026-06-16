import { CommonModule } from '@angular/common';
import { Component, Inject, OnInit, Optional } from '@angular/core';
import { FormArray, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatStepperModule } from '@angular/material/stepper';

import {
  EditableQuizMeta,
  EditableQuizPayload,
  GenerateQuizDraftResponse,
  QuizCreationPayload,
  QuizQuestionPayload,
  QuizService,
} from '../core/quiz.service';

interface QuizWizardDialogData {
  draft?: GenerateQuizDraftResponse;
  editQuiz?: EditableQuizMeta;
}

@Component({
  selector: 'app-quiz-wizard',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatDialogModule,
    MatStepperModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatCardModule,
  ],
  templateUrl: './quiz-wizard.component.html',
  styleUrl: './quiz-wizard.component.css',
})
export class QuizWizardComponent implements OnInit {
  readonly detailsForm;
  readonly questionsForm;

  isSubmitting = false;
  isLoadingQuiz = false;
  errorMessage = '';

  constructor(
    private readonly fb: FormBuilder,
    private readonly quizService: QuizService,
    readonly dialogRef: MatDialogRef<QuizWizardComponent>,
    @Optional() @Inject(MAT_DIALOG_DATA) private readonly data: QuizWizardDialogData | null,
  ) {
    this.detailsForm = this.fb.nonNullable.group({
      title: ['', [Validators.required]],
      description: [''],
      durationMinutes: [30, [Validators.required, Validators.min(1)]],
    });

    this.questionsForm = this.fb.group({
      questions: this.fb.array([this.createQuestionGroup()]),
    });

    // In edit mode, start in loading state before first change detection pass.
    this.isLoadingQuiz = Boolean(this.data?.editQuiz);

    if (this.data?.draft) {
      this.applyDraft(this.data.draft);
    }
  }

  ngOnInit(): void {
    if (this.isEditMode && this.data?.editQuiz) {
      this.loadQuizForEdit(this.data.editQuiz);
    }
  }

  get isEditMode(): boolean {
    return Boolean(this.data?.editQuiz);
  }

  get questions(): FormArray {
    return this.questionsForm.get('questions') as FormArray;
  }

  get totalMarks(): number {
    return this.questions.controls.reduce((sum, control) => {
      const marks = Number(control.get('marks')?.value ?? 0);
      return sum + (Number.isFinite(marks) ? marks : 0);
    }, 0);
  }

  addQuestion(): void {
    if (this.isEditMode) {
      return;
    }
    this.questions.push(this.createQuestionGroup());
  }

  removeQuestion(index: number): void {
    if (this.isEditMode || this.questions.length <= 1) {
      return;
    }
    this.questions.removeAt(index);
  }

  createQuiz(): void {
    if (this.detailsForm.invalid || this.questionsForm.invalid || this.questions.length < 1) {
      this.detailsForm.markAllAsTouched();
      this.questionsForm.markAllAsTouched();
      return;
    }

    this.isSubmitting = true;
    this.errorMessage = '';

    if (this.isEditMode) {
      const editPayload = this.buildEditPayload();
      if (!editPayload) {
        this.errorMessage = 'Failed to prepare quiz update payload.';
        this.isSubmitting = false;
        return;
      }
      this.quizService.updateQuiz(editPayload).subscribe({
        next: () => {
          this.dialogRef.close(true);
        },
        error: () => {
          this.errorMessage = 'Failed to update quiz. Please try again.';
          this.isSubmitting = false;
        },
      });
      return;
    }

    const payload = this.buildPayload();
    this.quizService.createQuiz(payload).subscribe({
      next: () => {
        this.dialogRef.close(true);
      },
      error: () => {
        this.errorMessage = 'Failed to create quiz. Please try again.';
        this.isSubmitting = false;
      },
    });
  }

  private createQuestionGroup() {
    return this.fb.nonNullable.group({
      questionId: [0],
      optionAId: [0],
      optionBId: [0],
      optionCId: [0],
      optionDId: [0],
      questionText: ['', [Validators.required]],
      optionA: ['', [Validators.required]],
      optionB: ['', [Validators.required]],
      optionC: ['', [Validators.required]],
      optionD: ['', [Validators.required]],
      correctAnswer: ['', [Validators.required, Validators.pattern(/^[ABCD]$/)]],
      marks: [1, [Validators.required, Validators.min(1)]],
    });
  }

  private loadQuizForEdit(quiz: EditableQuizMeta): void {
    this.isLoadingQuiz = true;
    this.errorMessage = '';

    this.detailsForm.patchValue({
      title: quiz.title,
      description: quiz.description ?? '',
      durationMinutes: quiz.duration_minutes,
    });

    this.quizService.getEditableQuizQuestions(quiz.id).subscribe({
      next: (questions) => {
        try {
          const questionGroups = questions.map((question) => {
            const sortedAnswers = [...question.answers].sort((a, b) => a.id - b.id);
            if (sortedAnswers.length < 4) {
              return this.createQuestionGroup();
            }

            const correctIndex = Math.max(
              sortedAnswers.findIndex((answer) => answer.is_correct),
              0,
            );
            const correctLabel = ['A', 'B', 'C', 'D'][correctIndex] ?? 'A';

            return this.fb.nonNullable.group({
              questionId: [question.id],
              optionAId: [sortedAnswers[0].id],
              optionBId: [sortedAnswers[1].id],
              optionCId: [sortedAnswers[2].id],
              optionDId: [sortedAnswers[3].id],
              questionText: [question.question_text, [Validators.required]],
              optionA: [sortedAnswers[0].answer_text, [Validators.required]],
              optionB: [sortedAnswers[1].answer_text, [Validators.required]],
              optionC: [sortedAnswers[2].answer_text, [Validators.required]],
              optionD: [sortedAnswers[3].answer_text, [Validators.required]],
              correctAnswer: [correctLabel, [Validators.required, Validators.pattern(/^[ABCD]$/)]],
              marks: [Number(question.marks) || 1, [Validators.required, Validators.min(1)]],
            });
          });

          const questionsArray = this.fb.array(
            questionGroups.length ? questionGroups : [this.createQuestionGroup()],
          );
          this.questionsForm.setControl('questions', questionsArray);
        } catch {
          this.errorMessage = 'Failed to parse quiz details for editing.';
        } finally {
          this.isLoadingQuiz = false;
        }
      },
      error: () => {
        this.errorMessage = 'Failed to load quiz details for editing.';
        this.isLoadingQuiz = false;
      },
    });
  }

  private applyDraft(draft: GenerateQuizDraftResponse): void {
    this.detailsForm.patchValue({
      title: draft.title,
      description: draft.description,
      durationMinutes: draft.duration_minutes,
    });

    const questionGroups = draft.questions.map((question) =>
      this.fb.nonNullable.group({
        questionId: [0],
        optionAId: [0],
        optionBId: [0],
        optionCId: [0],
        optionDId: [0],
        questionText: [question.question_text, [Validators.required]],
        optionA: [question.options.A, [Validators.required]],
        optionB: [question.options.B, [Validators.required]],
        optionC: [question.options.C, [Validators.required]],
        optionD: [question.options.D, [Validators.required]],
        correctAnswer: [question.correct_answer.toUpperCase(), [Validators.required, Validators.pattern(/^[ABCD]$/)]],
        marks: [Number(question.marks) || 1, [Validators.required, Validators.min(1)]],
      }),
    );

    const questionsArray = this.fb.array(
      questionGroups.length ? questionGroups : [this.createQuestionGroup()],
    );
    this.questionsForm.setControl('questions', questionsArray);
  }

  private buildPayload(): QuizCreationPayload {
    const details = this.detailsForm.getRawValue();
    const questions: QuizQuestionPayload[] = this.questions.controls.map((control) => {
      const value = control.getRawValue();
      return {
        questionText: value.questionText,
        options: {
          A: value.optionA,
          B: value.optionB,
          C: value.optionC,
          D: value.optionD,
        },
        correctAnswer: value.correctAnswer,
        marks: Number(value.marks),
      };
    });

    return {
      title: details.title,
      description: details.description || '',
      durationMinutes: Number(details.durationMinutes),
      questions,
    };
  }

  private buildEditPayload(): EditableQuizPayload | null {
    const quiz = this.data?.editQuiz;
    if (!quiz) {
      return null;
    }

    const details = this.detailsForm.getRawValue();
    const questions = this.questions.controls.map((control) => {
      const value = control.getRawValue();
      return {
        id: Number(value.questionId),
        quiz_id: quiz.id,
        question_text: value.questionText,
        marks: Number(value.marks),
        answers: [
          {
            id: Number(value.optionAId),
            answer_text: value.optionA,
            is_correct: value.correctAnswer === 'A',
          },
          {
            id: Number(value.optionBId),
            answer_text: value.optionB,
            is_correct: value.correctAnswer === 'B',
          },
          {
            id: Number(value.optionCId),
            answer_text: value.optionC,
            is_correct: value.correctAnswer === 'C',
          },
          {
            id: Number(value.optionDId),
            answer_text: value.optionD,
            is_correct: value.correctAnswer === 'D',
          },
        ],
      };
    });

    if (questions.some((question) => question.id <= 0 || question.answers.some((answer) => answer.id <= 0))) {
      return null;
    }

    return {
      quiz: {
        id: quiz.id,
        title: details.title,
        description: details.description || '',
        duration_minutes: Number(details.durationMinutes),
      },
      questions,
    };
  }
}
