from sqlalchemy.orm import Session

from app.core.security import get_password_hash, verify_password
from app.models.attempt import AttemptAnswer, QuizAssignment, QuizAttempt
from app.models.user import User


ALLOWED_ROLES = {"admin", "teacher", "student"}


def authenticate_user(db: Session, username: str, password: str) -> User | None:
    user = db.query(User).filter(User.username == username).first()
    if not user:
        return None
    if not verify_password(password, user.password):
        return None
    return user


def login_user(db: Session, username: str, password: str) -> User | None:
    user = authenticate_user(db, username, password)
    return user


def create_user(
    db: Session,
    username: str,
    password: str,
    role: str,
    first_name: str | None = None,
    last_name: str | None = None,
    email: str | None = None,
) -> User:
    if role not in ALLOWED_ROLES:
        raise ValueError("Invalid role")

    user = User(
        username=username,
        first_name=first_name,
        last_name=last_name,
        email=email,
        password=get_password_hash(password),
        role=role,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def seed_default_admin(db: Session) -> None:
    admin = db.query(User).filter(User.username == "admin").first()
    if admin:
        return
    create_user(
        db=db,
        username="admin",
        password="admin",
        role="admin",
        first_name="Admin",
        last_name="User",
        email="admin@example.com",
    )


def get_all_teachers(db: Session) -> list[User]:
    return db.query(User).filter(User.role == "teacher").order_by(User.id.asc()).all()


def get_all_students(db: Session) -> list[User]:
    return db.query(User).filter(User.role == "student").order_by(User.id.asc()).all()


def change_password(
    db: Session,
    user: User,
    current_password: str,
    new_password: str,
) -> bool:
    if not verify_password(current_password, user.password):
        return False

    user.password = get_password_hash(new_password)
    db.add(user)
    db.commit()
    db.refresh(user)
    return True


def delete_student_with_scores(db: Session, student_id: int) -> None:
    student = db.query(User).filter(User.id == student_id).first()
    if not student:
        raise LookupError("Student not found")
    if student.role != "student":
        raise PermissionError("Only students can be deleted from this endpoint")

    attempt_ids = [row[0] for row in db.query(QuizAttempt.id).filter(QuizAttempt.student_id == student_id).all()]
    if attempt_ids:
        db.query(AttemptAnswer).filter(AttemptAnswer.attempt_id.in_(attempt_ids)).delete(
            synchronize_session=False
        )

    db.query(QuizAttempt).filter(QuizAttempt.student_id == student_id).delete(synchronize_session=False)
    db.query(QuizAssignment).filter(QuizAssignment.student_id == student_id).delete(
        synchronize_session=False
    )
    db.delete(student)
    db.commit()
