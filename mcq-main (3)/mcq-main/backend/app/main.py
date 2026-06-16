from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text

from app.api.admin import router as admin_router
from app.api.auth import router as auth_router
from app.api.student import router as student_router
from app.api.teacher import router as teacher_router
from app.db.base import Base
from app.db.session import SessionLocal, engine
from app.models.attempt import AttemptAnswer, QuizAssignment, QuizAttempt  # noqa: F401
from app.models.exam import Quiz  # noqa: F401
from app.models.question import Answer, Question  # noqa: F401
from app.models.user import User  # noqa: F401
from app.services.auth import seed_default_admin


app = FastAPI(title="MCQ Backend")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:4200",
        "http://127.0.0.1:4200",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(teacher_router)
app.include_router(student_router)
app.include_router(admin_router)


def ensure_user_columns() -> None:
    with engine.begin() as conn:
        table_exists = conn.execute(
            text("SELECT name FROM sqlite_master WHERE type='table' AND name='users'")
        ).scalar_one_or_none()
        if not table_exists:
            return

        existing_columns = {
            row[1] for row in conn.execute(text("PRAGMA table_info(users)")).fetchall()
        }

        if "first_name" not in existing_columns:
            conn.execute(text("ALTER TABLE users ADD COLUMN first_name VARCHAR(100)"))
        if "last_name" not in existing_columns:
            conn.execute(text("ALTER TABLE users ADD COLUMN last_name VARCHAR(100)"))
        if "email" not in existing_columns:
            conn.execute(text("ALTER TABLE users ADD COLUMN email VARCHAR(255)"))

        existing_indexes = {
            row[1] for row in conn.execute(text("PRAGMA index_list(users)")).fetchall()
        }
        if "ix_users_email" not in existing_indexes:
            conn.execute(text("CREATE UNIQUE INDEX ix_users_email ON users (email)"))


def ensure_quiz_columns() -> None:
    with engine.begin() as conn:
        table_exists = conn.execute(
            text("SELECT name FROM sqlite_master WHERE type='table' AND name='quizzes'")
        ).scalar_one_or_none()
        if not table_exists:
            return

        existing_columns = {
            row[1] for row in conn.execute(text("PRAGMA table_info(quizzes)")).fetchall()
        }

        if "duration_minutes" not in existing_columns:
            conn.execute(
                text(
                    "ALTER TABLE quizzes "
                    "ADD COLUMN duration_minutes INTEGER NOT NULL DEFAULT 30"
                )
            )


@app.on_event("startup")
def on_startup() -> None:
    Base.metadata.create_all(bind=engine)
    ensure_user_columns()
    ensure_quiz_columns()
    db = SessionLocal()
    try:
        seed_default_admin(db)
    finally:
        db.close()
