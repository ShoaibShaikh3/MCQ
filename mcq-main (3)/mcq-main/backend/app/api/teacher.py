from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session

from app.api.deps import get_db, require_teacher
from app.models.user import User
from app.schemas.attempt import (
    AssignQuizRequest,
    AssignQuizResult,
    QuizAssignmentStatusResponse,
    TeacherQuizAttemptDetailResponse,
)
from app.schemas.exam import (
    GenerateQuizDraftRequest,
    GenerateQuizDraftResponse,
    QuizCreateRequest,
    QuizResponse,
    QuizUpdateRequest,
    TeacherStudentAssignedQuizReportResponse,
)
from app.schemas.question import (
    AnswerCreateRequest,
    AnswerResponse,
    AnswerUpdateRequest,
    QuestionCreateRequest,
    QuestionResponse,
    QuestionUpdateRequest,
)
from app.schemas.user import StudentResponse, TeacherResponse
from app.services.auth import get_all_students, get_all_teachers
from app.services.exam import (
    add_answer_to_question,
    add_question_to_quiz,
    assign_quiz_to_students,
    create_quiz,
    delete_quiz,
    get_answers_by_question_id,
    get_teacher_quiz_attempt_detail,
    get_quiz_assignment_status,
    get_quizzes_by_teacher_id,
    get_questions_by_quiz_id,
    get_teacher_student_assigned_quiz_reports,
    get_students_assigned_to_teacher_quizzes,
    update_answer,
    update_question,
    update_quiz,
)
from app.services.quiz_generation import QuizGenerationError, generate_quiz_draft


router = APIRouter(tags=["teachers"])


@router.get("/teachers", response_model=list[TeacherResponse])
def list_teachers(db: Session = Depends(get_db)) -> list[TeacherResponse]:
    return get_all_teachers(db)


@router.get("/teacher/students", response_model=list[StudentResponse])
def list_students(
    db: Session = Depends(get_db),
    _teacher: User = Depends(require_teacher),
) -> list[StudentResponse]:
    return get_all_students(db)


@router.get("/teacher/reports/students", response_model=list[StudentResponse])
def list_report_students(
    db: Session = Depends(get_db),
    teacher: User = Depends(require_teacher),
) -> list[StudentResponse]:
    return get_students_assigned_to_teacher_quizzes(db=db, teacher_id=teacher.id)


@router.get(
    "/teacher/reports/students/{student_id}/quizzes",
    response_model=list[TeacherStudentAssignedQuizReportResponse],
)
def list_report_student_quizzes(
    student_id: int,
    db: Session = Depends(get_db),
    teacher: User = Depends(require_teacher),
) -> list[TeacherStudentAssignedQuizReportResponse]:
    try:
        return get_teacher_student_assigned_quiz_reports(
            db=db,
            teacher_id=teacher.id,
            student_id=student_id,
        )
    except LookupError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc


@router.post("/teacher/quizzes", response_model=QuizResponse, status_code=status.HTTP_201_CREATED)
def create_teacher_quiz(
    payload: QuizCreateRequest,
    db: Session = Depends(get_db),
    teacher: User = Depends(require_teacher),
) -> QuizResponse:
    return create_quiz(
        db=db,
        title=payload.title,
        description=payload.description,
        duration_minutes=payload.duration_minutes,
        teacher_id=teacher.id,
    )


@router.put("/teacher/quizzes/{quiz_id}", response_model=QuizResponse)
def update_teacher_quiz(
    quiz_id: int,
    payload: QuizUpdateRequest,
    db: Session = Depends(get_db),
    teacher: User = Depends(require_teacher),
) -> QuizResponse:
    try:
        return update_quiz(
            db=db,
            quiz_id=quiz_id,
            title=payload.title,
            description=payload.description,
            duration_minutes=payload.duration_minutes,
            teacher_id=teacher.id,
        )
    except LookupError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except PermissionError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc


@router.delete("/teacher/quizzes/{quiz_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_teacher_quiz(
    quiz_id: int,
    db: Session = Depends(get_db),
    teacher: User = Depends(require_teacher),
) -> Response:
    try:
        delete_quiz(db=db, quiz_id=quiz_id, teacher_id=teacher.id)
        return Response(status_code=status.HTTP_204_NO_CONTENT)
    except LookupError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except PermissionError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc


@router.post("/teacher/quizzes/generate-draft", response_model=GenerateQuizDraftResponse)
def generate_teacher_quiz_draft(
    payload: GenerateQuizDraftRequest,
    _teacher: User = Depends(require_teacher),
) -> GenerateQuizDraftResponse:
    try:
        return generate_quiz_draft(topic=payload.topic)
    except QuizGenerationError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc


@router.get("/teachers/{teacher_id}/quizzes", response_model=list[QuizResponse])
def list_quizzes_by_teacher_id(
    teacher_id: int,
    db: Session = Depends(get_db),
) -> list[QuizResponse]:
    return get_quizzes_by_teacher_id(db, teacher_id)


@router.get("/teacher/quizzes/{quiz_id}/questions", response_model=list[QuestionResponse])
def list_quiz_questions(
    quiz_id: int,
    db: Session = Depends(get_db),
    teacher: User = Depends(require_teacher),
) -> list[QuestionResponse]:
    try:
        return get_questions_by_quiz_id(db, quiz_id=quiz_id, teacher_id=teacher.id)
    except LookupError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except PermissionError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc


@router.post(
    "/teacher/quizzes/{quiz_id}/questions",
    response_model=QuestionResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_quiz_question(
    quiz_id: int,
    payload: QuestionCreateRequest,
    db: Session = Depends(get_db),
    teacher: User = Depends(require_teacher),
) -> QuestionResponse:
    try:
        return add_question_to_quiz(
            db=db,
            quiz_id=quiz_id,
            question_text=payload.question_text,
            marks=payload.marks,
            teacher_id=teacher.id,
        )
    except LookupError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except PermissionError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc


@router.put("/teacher/questions/{question_id}", response_model=QuestionResponse)
def update_teacher_question(
    question_id: int,
    payload: QuestionUpdateRequest,
    db: Session = Depends(get_db),
    teacher: User = Depends(require_teacher),
) -> QuestionResponse:
    try:
        return update_question(
            db=db,
            question_id=question_id,
            question_text=payload.question_text,
            marks=payload.marks,
            teacher_id=teacher.id,
        )
    except LookupError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except PermissionError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc


@router.get("/teacher/quizzes/{quiz_id}/status", response_model=list[QuizAssignmentStatusResponse])
def get_quiz_status(
    quiz_id: int,
    db: Session = Depends(get_db),
    teacher: User = Depends(require_teacher),
) -> list[QuizAssignmentStatusResponse]:
    try:
        return get_quiz_assignment_status(db=db, quiz_id=quiz_id, teacher_id=teacher.id)
    except LookupError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except PermissionError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc


@router.get(
    "/teacher/quizzes/{quiz_id}/students/{student_id}/attempt-details",
    response_model=TeacherQuizAttemptDetailResponse,
)
def get_quiz_attempt_detail(
    quiz_id: int,
    student_id: int,
    db: Session = Depends(get_db),
    teacher: User = Depends(require_teacher),
) -> TeacherQuizAttemptDetailResponse:
    try:
        return get_teacher_quiz_attempt_detail(
            db=db,
            quiz_id=quiz_id,
            student_id=student_id,
            teacher_id=teacher.id,
        )
    except LookupError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except PermissionError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc


@router.post(
    "/teacher/questions/{question_id}/answers",
    response_model=AnswerResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_question_answer(
    question_id: int,
    payload: AnswerCreateRequest,
    db: Session = Depends(get_db),
    teacher: User = Depends(require_teacher),
) -> AnswerResponse:
    try:
        return add_answer_to_question(
            db=db,
            question_id=question_id,
            answer_text=payload.answer_text,
            is_correct=payload.is_correct,
            teacher_id=teacher.id,
        )
    except LookupError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except PermissionError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc


@router.get("/teacher/questions/{question_id}/answers", response_model=list[AnswerResponse])
def list_question_answers(
    question_id: int,
    db: Session = Depends(get_db),
    teacher: User = Depends(require_teacher),
) -> list[AnswerResponse]:
    try:
        return get_answers_by_question_id(db=db, question_id=question_id, teacher_id=teacher.id)
    except LookupError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except PermissionError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc


@router.put("/teacher/answers/{answer_id}", response_model=AnswerResponse)
def update_teacher_answer(
    answer_id: int,
    payload: AnswerUpdateRequest,
    db: Session = Depends(get_db),
    teacher: User = Depends(require_teacher),
) -> AnswerResponse:
    try:
        return update_answer(
            db=db,
            answer_id=answer_id,
            answer_text=payload.answer_text,
            is_correct=payload.is_correct,
            teacher_id=teacher.id,
        )
    except LookupError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except PermissionError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc


@router.post(
    "/teacher/quizzes/{quiz_id}/assign",
    response_model=AssignQuizResult,
    status_code=status.HTTP_201_CREATED,
)
def assign_quiz(
    quiz_id: int,
    payload: AssignQuizRequest,
    db: Session = Depends(get_db),
    teacher: User = Depends(require_teacher),
) -> AssignQuizResult:
    try:
        assignments, assigned_student_ids, already_assigned_student_ids = assign_quiz_to_students(
            db=db,
            quiz_id=quiz_id,
            teacher_id=teacher.id,
            student_ids=payload.student_ids,
        )
        return AssignQuizResult(
            assigned_student_ids=assigned_student_ids,
            already_assigned_student_ids=already_assigned_student_ids,
            assignments=assignments,
        )
    except LookupError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except PermissionError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
