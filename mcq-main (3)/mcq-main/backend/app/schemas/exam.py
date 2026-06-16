from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class QuizCreateRequest(BaseModel):
    title: str
    description: str | None = None
    duration_minutes: int


class QuizUpdateRequest(BaseModel):
    title: str
    description: str | None = None
    duration_minutes: int = Field(gt=0)


class QuizResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    description: str | None = None
    duration_minutes: int
    teacher_id: int


class AssignedQuizResponse(BaseModel):
    id: int
    title: str
    description: str | None = None
    duration_minutes: int
    teacher_id: int
    questions_count: int


class TeacherStudentAssignedQuizReportResponse(BaseModel):
    quiz_id: int
    title: str
    description: str | None = None
    questions_count: int
    attempted_status: str


class GenerateQuizDraftRequest(BaseModel):
    topic: str = Field(min_length=2, max_length=120)


class QuizDraftOptions(BaseModel):
    A: str
    B: str
    C: str
    D: str


class QuizDraftQuestion(BaseModel):
    question_text: str
    options: QuizDraftOptions
    correct_answer: Literal["A", "B", "C", "D"]
    marks: int = Field(default=1, gt=0)


class GenerateQuizDraftResponse(BaseModel):
    title: str
    description: str
    duration_minutes: int = Field(gt=0)
    questions: list[QuizDraftQuestion] = Field(min_length=10, max_length=10)
