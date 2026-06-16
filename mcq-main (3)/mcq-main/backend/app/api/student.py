from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db, require_student
from app.models.user import User
from app.schemas.attempt import (
    AttemptResultResponse,
    MessageResponse,
    SaveAttemptAnswerRequest,
    StudentCompletedQuizResultResponse,
    StudentQuizAttemptDetailResponse,
    StartQuizAttemptResponse,
)
from app.schemas.exam import AssignedQuizResponse
from app.services.exam import (
    get_completed_quiz_results_by_student_id,
    get_assigned_quizzes_by_student_id,
    get_attempt_result,
    get_student_attempt_detail,
    save_attempt_answer,
    start_quiz_attempt,
    submit_quiz_attempt,
)


router = APIRouter(tags=["students"])


@router.get("/students/{student_id}/assigned-quizzes", response_model=list[AssignedQuizResponse])
def list_assigned_quizzes(
    student_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[AssignedQuizResponse]:
    # Students can only access their own assigned quizzes.
    if current_user.role == "student" and current_user.id != student_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only view your own assigned quizzes",
        )

    try:
        return get_assigned_quizzes_by_student_id(db=db, student_id=student_id)
    except LookupError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc


@router.get("/students/{student_id}/completed-results", response_model=list[StudentCompletedQuizResultResponse])
def list_completed_results(
    student_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[StudentCompletedQuizResultResponse]:
    if current_user.role == "student" and current_user.id != student_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only view your own completed results",
        )

    try:
        return get_completed_quiz_results_by_student_id(db=db, student_id=student_id)
    except LookupError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc


@router.post("/student/quizzes/{quiz_id}/start", response_model=StartQuizAttemptResponse)
def start_quiz(
    quiz_id: int,
    db: Session = Depends(get_db),
    student: User = Depends(require_student),
) -> StartQuizAttemptResponse:
    try:
        return start_quiz_attempt(db=db, quiz_id=quiz_id, student_id=student.id)
    except LookupError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except PermissionError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc


@router.put("/student/attempts/{attempt_id}/answers", response_model=MessageResponse)
def save_answer(
    attempt_id: int,
    payload: SaveAttemptAnswerRequest,
    db: Session = Depends(get_db),
    student: User = Depends(require_student),
) -> MessageResponse:
    try:
        save_attempt_answer(
            db=db,
            attempt_id=attempt_id,
            student_id=student.id,
            question_id=payload.question_id,
            selected_answer_id=payload.selected_answer_id,
        )
        return MessageResponse(message="Answer saved")
    except LookupError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc


@router.post("/student/attempts/{attempt_id}/submit", response_model=AttemptResultResponse)
def submit_attempt(
    attempt_id: int,
    db: Session = Depends(get_db),
    student: User = Depends(require_student),
) -> AttemptResultResponse:
    try:
        return submit_quiz_attempt(db=db, attempt_id=attempt_id, student_id=student.id)
    except LookupError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc


@router.get("/student/attempts/{attempt_id}/result", response_model=AttemptResultResponse)
def get_result(
    attempt_id: int,
    db: Session = Depends(get_db),
    student: User = Depends(require_student),
) -> AttemptResultResponse:
    try:
        return get_attempt_result(db=db, attempt_id=attempt_id, student_id=student.id)
    except LookupError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc


@router.get("/student/attempts/{attempt_id}/details", response_model=StudentQuizAttemptDetailResponse)
def get_result_details(
    attempt_id: int,
    db: Session = Depends(get_db),
    student: User = Depends(require_student),
) -> StudentQuizAttemptDetailResponse:
    try:
        return get_student_attempt_detail(db=db, attempt_id=attempt_id, student_id=student.id)
    except LookupError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc
