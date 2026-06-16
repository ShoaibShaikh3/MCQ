from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.api.deps import get_db, require_admin
from app.schemas.user import MessageResponse, StudentResponse, TeacherCreateRequest, TeacherResponse
from app.services.auth import create_user, delete_student_with_scores, get_all_students


router = APIRouter(prefix="/admin", tags=["admin"])


@router.post("/teachers", response_model=TeacherResponse, status_code=status.HTTP_201_CREATED)
def create_teacher(
    payload: TeacherCreateRequest,
    db: Session = Depends(get_db),
    _admin=Depends(require_admin),
) -> TeacherResponse:
    try:
        return create_user(
            db=db,
            username=payload.username,
            password="1100",
            role="teacher",
            first_name=payload.first_name,
            last_name=payload.last_name,
            email=payload.email,
        )
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Username or email already exists",
        ) from exc


@router.get("/students", response_model=list[StudentResponse])
def list_students(
    db: Session = Depends(get_db),
    _admin=Depends(require_admin),
) -> list[StudentResponse]:
    return get_all_students(db)


@router.delete("/students/{student_id}", response_model=MessageResponse)
def delete_student(
    student_id: int,
    db: Session = Depends(get_db),
    _admin=Depends(require_admin),
) -> MessageResponse:
    try:
        delete_student_with_scores(db=db, student_id=student_id)
    except LookupError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except PermissionError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    return MessageResponse(message="Student deleted successfully")
