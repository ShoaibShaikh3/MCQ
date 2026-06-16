from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db
from app.core.security import create_access_token
from app.models.user import User
from app.schemas.user import (
    ChangePasswordRequest,
    LoginRequest,
    MessageResponse,
    StudentRegisterRequest,
    StudentRegisterResponse,
    TokenResponse,
)
from app.services.auth import change_password, create_user, login_user


router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)) -> TokenResponse:
    user = login_user(db, payload.username, payload.password)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username or password",
        )

    token = create_access_token(subject=user.username)
    return TokenResponse(
        id=user.id,
        access_token=token,
        role=user.role,
        username=user.username,
        first_name=user.first_name,
        last_name=user.last_name,
        email=user.email,
    )


@router.post("/change-password", response_model=MessageResponse)
def update_password(
    payload: ChangePasswordRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> MessageResponse:
    if payload.new_password == payload.current_password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="New password must be different from current password",
        )

    updated = change_password(
        db=db,
        user=current_user,
        current_password=payload.current_password,
        new_password=payload.new_password,
    )
    if not updated:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect",
        )

    return MessageResponse(message="Password updated successfully")


@router.post("/register/student", response_model=StudentRegisterResponse, status_code=status.HTTP_201_CREATED)
def register_student(
    payload: StudentRegisterRequest,
    db: Session = Depends(get_db),
) -> StudentRegisterResponse:
    try:
        return create_user(
            db=db,
            username=payload.username,
            password=payload.password,
            role="student",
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


@router.post("/register", response_model=StudentRegisterResponse, status_code=status.HTTP_201_CREATED)
def register_student_alias(
    payload: StudentRegisterRequest,
    db: Session = Depends(get_db),
) -> StudentRegisterResponse:
    return register_student(payload=payload, db=db)
