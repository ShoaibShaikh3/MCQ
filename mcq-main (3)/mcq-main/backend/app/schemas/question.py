from pydantic import BaseModel, ConfigDict, Field


class QuestionCreateRequest(BaseModel):
    question_text: str
    marks: int = Field(gt=0)


class QuestionUpdateRequest(BaseModel):
    question_text: str
    marks: int = Field(gt=0)


class QuestionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    quiz_id: int
    question_text: str
    marks: int


class AnswerCreateRequest(BaseModel):
    answer_text: str
    is_correct: bool = False


class AnswerUpdateRequest(BaseModel):
    answer_text: str
    is_correct: bool = False


class AnswerResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    question_id: int
    answer_text: str
    is_correct: bool
