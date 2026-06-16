from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class AssignQuizRequest(BaseModel):
    student_ids: list[int] = Field(min_length=1)


class QuizAssignmentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    quiz_id: int
    student_id: int
    teacher_id: int
    assigned_at: datetime


class AssignQuizResult(BaseModel):
    assigned_student_ids: list[int]
    already_assigned_student_ids: list[int]
    assignments: list[QuizAssignmentResponse]


class AttemptOptionResponse(BaseModel):
    id: int
    answer_text: str


class AttemptQuestionResponse(BaseModel):
    id: int
    question_text: str
    marks: int
    options: list[AttemptOptionResponse]


class StartQuizAttemptResponse(BaseModel):
    attempt_id: int
    quiz_id: int
    title: str
    description: str | None = None
    duration_minutes: int
    started_at: datetime
    expires_at: datetime
    remaining_seconds: int
    questions: list[AttemptQuestionResponse]


class SaveAttemptAnswerRequest(BaseModel):
    question_id: int
    selected_answer_id: int


class MessageResponse(BaseModel):
    message: str


class AttemptResultQuestionResponse(BaseModel):
    question_id: int
    selected_answer_id: int | None = None
    is_correct: bool
    marks_awarded: int
    max_marks: int


class AttemptResultResponse(BaseModel):
    attempt_id: int
    quiz_id: int
    status: str
    score_obtained: int
    total_marks: int
    submitted_at: datetime
    questions: list[AttemptResultQuestionResponse]


class StudentCompletedQuizResultResponse(BaseModel):
    attempt_id: int
    quiz_id: int
    title: str
    description: str | None = None
    duration_minutes: int
    questions_count: int
    status: str
    score_obtained: int
    total_marks: int
    submitted_at: datetime | None = None


class StudentQuizAttemptQuestionDetailResponse(BaseModel):
    question_id: int
    question_text: str
    selected_answer: str | None = None
    correct_answer: str | None = None
    is_correct: bool
    marks_awarded: int
    max_marks: int


class StudentQuizAttemptDetailResponse(BaseModel):
    attempt_id: int
    quiz_id: int
    title: str
    description: str | None = None
    status: str
    score_obtained: int
    total_marks: int
    submitted_at: datetime | None = None
    questions: list[StudentQuizAttemptQuestionDetailResponse]


class QuizAssignmentStatusResponse(BaseModel):
    student_id: int
    first_name: str | None = None
    last_name: str | None = None
    email: str | None = None
    status: str


class TeacherQuizAttemptQuestionDetailResponse(BaseModel):
    question_id: int
    question_text: str
    selected_answer: str | None = None
    correct_answer: str | None = None
    is_correct: bool
    marks_awarded: int
    max_marks: int


class TeacherQuizAttemptDetailResponse(BaseModel):
    student_id: int
    first_name: str | None = None
    last_name: str | None = None
    email: str | None = None
    quiz_id: int
    attempt_id: int
    status: str
    score_obtained: int | None = None
    total_marks: int | None = None
    submitted_at: datetime | None = None
    questions: list[TeacherQuizAttemptQuestionDetailResponse]
