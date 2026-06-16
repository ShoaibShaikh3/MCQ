import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import {
  Observable,
  concatMap,
  forkJoin,
  from,
  map,
  mapTo,
  of,
  switchMap,
  timeout,
  throwError,
  toArray,
} from 'rxjs';

export interface Quiz {
  id: number;
  title: string;
  description: string | null;
  duration_minutes: number;
  teacher_id: number;
}

export interface QuizListItem extends Quiz {
  questionsCount: number;
}

export interface AssignedQuizItem {
  id: number;
  title: string;
  description: string | null;
  duration_minutes: number;
  teacher_id: number;
  questions_count: number;
}

export interface StudentListItem {
  id: number;
  username: string;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
  role: 'student';
}

export interface TeacherReportStudentItem {
  id: number;
  username: string;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
  role: 'student';
}

export interface TeacherReportStudentQuizItem {
  quiz_id: number;
  title: string;
  description: string | null;
  questions_count: number;
  attempted_status: 'attempted' | 'not_attempted';
}

export interface AssignQuizResult {
  assigned_student_ids: number[];
  already_assigned_student_ids: number[];
  assignments: Array<{
    id: number;
    quiz_id: number;
    student_id: number;
    teacher_id: number;
    assigned_at: string;
  }>;
}

export interface QuizAssignmentStatusItem {
  student_id: number;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
  status: 'attempted' | 'not_attempted';
}

export interface TeacherAttemptQuestionDetailItem {
  question_id: number;
  question_text: string;
  selected_answer: string | null;
  correct_answer: string | null;
  is_correct: boolean;
  marks_awarded: number;
  max_marks: number;
}

export interface TeacherAttemptDetailResponse {
  student_id: number;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
  quiz_id: number;
  attempt_id: number;
  status: string;
  score_obtained: number | null;
  total_marks: number | null;
  submitted_at: string | null;
  questions: TeacherAttemptQuestionDetailItem[];
}

interface TeacherLite {
  id: number;
  username: string;
}

interface QuestionApiResponse {
  id: number;
  quiz_id: number;
  question_text: string;
  marks: number;
}

interface AnswerApiResponse {
  id: number;
  question_id: number;
  answer_text: string;
  is_correct: boolean;
}

export interface QuizQuestionPayload {
  questionText: string;
  options: {
    A: string;
    B: string;
    C: string;
    D: string;
  };
  correctAnswer: 'A' | 'B' | 'C' | 'D';
  marks: number;
}

export interface EditableQuizAnswer {
  id: number;
  answer_text: string;
  is_correct: boolean;
}

export interface EditableQuizQuestion {
  id: number;
  quiz_id: number;
  question_text: string;
  marks: number;
  answers: EditableQuizAnswer[];
}

export interface EditableQuizMeta {
  id: number;
  title: string;
  description: string | null;
  duration_minutes: number;
}

export interface EditableQuizPayload {
  quiz: EditableQuizMeta;
  questions: EditableQuizQuestion[];
}

export interface QuizCreationPayload {
  title: string;
  description?: string;
  durationMinutes: number;
  questions: QuizQuestionPayload[];
}

export interface GenerateQuizDraftResponse {
  title: string;
  description: string;
  duration_minutes: number;
  questions: Array<{
    question_text: string;
    options: {
      A: string;
      B: string;
      C: string;
      D: string;
    };
    correct_answer: 'A' | 'B' | 'C' | 'D';
    marks: number;
  }>;
}

export interface AttemptOptionItem {
  id: number;
  answer_text: string;
}

export interface AttemptQuestionItem {
  id: number;
  question_text: string;
  marks: number;
  options: AttemptOptionItem[];
}

export interface StartQuizAttemptResponse {
  attempt_id: number;
  quiz_id: number;
  title: string;
  description: string | null;
  duration_minutes: number;
  started_at: string;
  expires_at: string;
  remaining_seconds: number;
  questions: AttemptQuestionItem[];
}

export interface AttemptResultQuestionItem {
  question_id: number;
  selected_answer_id: number | null;
  is_correct: boolean;
  marks_awarded: number;
  max_marks: number;
}

export interface AttemptResultResponse {
  attempt_id: number;
  quiz_id: number;
  status: string;
  score_obtained: number;
  total_marks: number;
  submitted_at: string;
  questions: AttemptResultQuestionItem[];
}

export interface StudentCompletedResultItem {
  attempt_id: number;
  quiz_id: number;
  title: string;
  description: string | null;
  duration_minutes: number;
  questions_count: number;
  status: string;
  score_obtained: number;
  total_marks: number;
  submitted_at: string | null;
}

export interface StudentAttemptQuestionDetailItem {
  question_id: number;
  question_text: string;
  selected_answer: string | null;
  correct_answer: string | null;
  is_correct: boolean;
  marks_awarded: number;
  max_marks: number;
}

export interface StudentAttemptDetailResponse {
  attempt_id: number;
  quiz_id: number;
  title: string;
  description: string | null;
  status: string;
  score_obtained: number;
  total_marks: number;
  submitted_at: string | null;
  questions: StudentAttemptQuestionDetailItem[];
}

@Injectable({
  providedIn: 'root',
})
export class QuizService {
  private readonly apiBaseUrl = 'http://localhost:8000';

  constructor(private readonly http: HttpClient) {}

  getMyQuizzes(username: string): Observable<QuizListItem[]> {
    return this.http.get<TeacherLite[]>(`${this.apiBaseUrl}/teachers`).pipe(
      map((teachers) => teachers.find((teacher) => teacher.username === username)),
      switchMap((teacher) => {
        if (!teacher) {
          return throwError(() => new Error('Teacher not found'));
        }
        return this.http.get<Quiz[]>(`${this.apiBaseUrl}/teachers/${teacher.id}/quizzes`);
      }),
      switchMap((quizzes) => {
        if (!quizzes.length) {
          return of([]);
        }

        return forkJoin(
          quizzes.map((quiz) =>
            this.http
              .get<unknown[]>(`${this.apiBaseUrl}/teacher/quizzes/${quiz.id}/questions`)
              .pipe(
                map((questions) => ({
                  ...quiz,
                  questionsCount: questions.length,
                })),
              ),
          ),
        );
      }),
    );
  }

  createQuiz(payload: QuizCreationPayload): Observable<void> {
    return this.http
      .post<{ id: number }>(`${this.apiBaseUrl}/teacher/quizzes`, {
        title: payload.title,
        description: payload.description,
        duration_minutes: payload.durationMinutes,
      })
      .pipe(
        concatMap((quiz) =>
          from(payload.questions).pipe(
            concatMap((question) =>
              this.http
                .post<{ id: number }>(`${this.apiBaseUrl}/teacher/quizzes/${quiz.id}/questions`, {
                  question_text: question.questionText,
                  marks: question.marks,
                })
                .pipe(
                  concatMap((createdQuestion) =>
                    from([
                      {
                        answer_text: question.options.A,
                        is_correct: question.correctAnswer === 'A',
                      },
                      {
                        answer_text: question.options.B,
                        is_correct: question.correctAnswer === 'B',
                      },
                      {
                        answer_text: question.options.C,
                        is_correct: question.correctAnswer === 'C',
                      },
                      {
                        answer_text: question.options.D,
                        is_correct: question.correctAnswer === 'D',
                      },
                    ]).pipe(
                      concatMap((answer) =>
                        this.http.post(
                          `${this.apiBaseUrl}/teacher/questions/${createdQuestion.id}/answers`,
                          answer,
                        ),
                      ),
                      toArray(),
                    ),
                  ),
                ),
            ),
            toArray(),
          ),
        ),
        mapTo(void 0),
      );
  }

  getEditableQuizQuestions(quizId: number): Observable<EditableQuizQuestion[]> {
    return this.http
      .get<QuestionApiResponse[]>(`${this.apiBaseUrl}/teacher/quizzes/${quizId}/questions`)
      .pipe(
      timeout(15000),
      switchMap((questions) => {
        if (!questions.length) {
          return of([] as EditableQuizQuestion[]);
        }
        return forkJoin(
          questions.map((question) =>
            this.http
              .get<AnswerApiResponse[]>(`${this.apiBaseUrl}/teacher/questions/${question.id}/answers`)
              .pipe(timeout(15000))
              .pipe(map((answers) => ({ ...question, answers }))),
          ),
        );
      }),
    );
  }

  updateQuiz(payload: EditableQuizPayload): Observable<void> {
    return this.http
      .put<Quiz>(`${this.apiBaseUrl}/teacher/quizzes/${payload.quiz.id}`, {
        title: payload.quiz.title,
        description: payload.quiz.description,
        duration_minutes: payload.quiz.duration_minutes,
      })
      .pipe(
        concatMap(() =>
          from(payload.questions).pipe(
            concatMap((question) =>
              this.http
                .put(
                  `${this.apiBaseUrl}/teacher/questions/${question.id}`,
                  {
                    question_text: question.question_text,
                    marks: question.marks,
                  },
                )
                .pipe(
                  concatMap(() =>
                    from(question.answers).pipe(
                      concatMap((answer) =>
                        this.http.put(`${this.apiBaseUrl}/teacher/answers/${answer.id}`, {
                          answer_text: answer.answer_text,
                          is_correct: answer.is_correct,
                        }),
                      ),
                      toArray(),
                    ),
                  ),
                ),
            ),
            toArray(),
          ),
        ),
        mapTo(void 0),
      );
  }

  deleteQuiz(quizId: number): Observable<void> {
    return this.http.delete(`${this.apiBaseUrl}/teacher/quizzes/${quizId}`).pipe(mapTo(void 0));
  }

  generateQuizDraft(topic: string): Observable<GenerateQuizDraftResponse> {
    return this.http.post<GenerateQuizDraftResponse>(
      `${this.apiBaseUrl}/teacher/quizzes/generate-draft`,
      { topic },
    );
  }

  getRegisteredStudents(): Observable<StudentListItem[]> {
    return this.http.get<StudentListItem[]>(`${this.apiBaseUrl}/teacher/students`);
  }

  getTeacherReportStudents(): Observable<TeacherReportStudentItem[]> {
    return this.http.get<TeacherReportStudentItem[]>(`${this.apiBaseUrl}/teacher/reports/students`);
  }

  getTeacherReportStudentQuizzes(studentId: number): Observable<TeacherReportStudentQuizItem[]> {
    return this.http.get<TeacherReportStudentQuizItem[]>(
      `${this.apiBaseUrl}/teacher/reports/students/${studentId}/quizzes`,
    );
  }

  assignQuiz(quizId: number, studentIds: number[]): Observable<AssignQuizResult> {
    return this.http.post<AssignQuizResult>(`${this.apiBaseUrl}/teacher/quizzes/${quizId}/assign`, {
      student_ids: studentIds,
    });
  }

  getAssignedQuizzes(studentId: number): Observable<AssignedQuizItem[]> {
    return this.http.get<AssignedQuizItem[]>(`${this.apiBaseUrl}/students/${studentId}/assigned-quizzes`);
  }

  getCompletedResults(studentId: number): Observable<StudentCompletedResultItem[]> {
    return this.http.get<StudentCompletedResultItem[]>(
      `${this.apiBaseUrl}/students/${studentId}/completed-results`,
    );
  }

  getQuizStatus(quizId: number): Observable<QuizAssignmentStatusItem[]> {
    return this.http.get<QuizAssignmentStatusItem[]>(`${this.apiBaseUrl}/teacher/quizzes/${quizId}/status`);
  }

  getTeacherAttemptDetails(quizId: number, studentId: number): Observable<TeacherAttemptDetailResponse> {
    return this.http.get<TeacherAttemptDetailResponse>(
      `${this.apiBaseUrl}/teacher/quizzes/${quizId}/students/${studentId}/attempt-details`,
    );
  }

  startQuiz(quizId: number): Observable<StartQuizAttemptResponse> {
    return this.http.post<StartQuizAttemptResponse>(`${this.apiBaseUrl}/student/quizzes/${quizId}/start`, {});
  }

  saveAttemptAnswer(attemptId: number, questionId: number, selectedAnswerId: number): Observable<void> {
    return this.http
      .put<{ message: string }>(`${this.apiBaseUrl}/student/attempts/${attemptId}/answers`, {
        question_id: questionId,
        selected_answer_id: selectedAnswerId,
      })
      .pipe(map(() => void 0));
  }

  submitAttempt(attemptId: number): Observable<AttemptResultResponse> {
    return this.http.post<AttemptResultResponse>(
      `${this.apiBaseUrl}/student/attempts/${attemptId}/submit`,
      {},
    );
  }

  getAttemptResult(attemptId: number): Observable<AttemptResultResponse> {
    return this.http.get<AttemptResultResponse>(`${this.apiBaseUrl}/student/attempts/${attemptId}/result`);
  }

  getStudentAttemptDetails(attemptId: number): Observable<StudentAttemptDetailResponse> {
    return this.http.get<StudentAttemptDetailResponse>(
      `${this.apiBaseUrl}/student/attempts/${attemptId}/details`,
    );
  }
}
