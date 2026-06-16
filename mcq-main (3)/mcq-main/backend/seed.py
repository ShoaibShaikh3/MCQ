"""
Seed script — populates all tables with realistic dummy data.

Run:
    python seed.py --force
"""

from datetime import datetime, timezone
from sqlalchemy import text

from app.core.security import get_password_hash
from app.db.base import Base
from app.db.session import SessionLocal, engine
from app.models.attempt import AttemptAnswer, QuizAssignment, QuizAttempt
from app.models.exam import Quiz
from app.models.question import Answer, Question
from app.models.user import User


def utcnow():
    return datetime.now(timezone.utc)


# ---------------------------------------------------------------------------
# CONFIG DATA
# ---------------------------------------------------------------------------

TEACHERS = [
    {"username": "teacher_1", "first_name": "Alice", "last_name": "Khan", "email": "teacher1@school.com"},
    {"username": "teacher_2", "first_name": "Bob", "last_name": "Patil", "email": "teacher2@school.com"},
    {"username": "teacher_3", "first_name": "Carol", "last_name": "Sharma", "email": "teacher3@school.com"},
    {"username": "teacher_4", "first_name": "David", "last_name": "Sheikh", "email": "teacher4@school.com"},
    {"username": "teacher_5", "first_name": "Eve", "last_name": "Rao", "email": "teacher5@school.com"},
]

STUDENTS = [
    {
        "username": f"student_{i:03}",
        "first_name": f"Student{i}",
        "last_name": "User",
        "email": f"student{i}@school.com",
    }
    for i in range(1, 101)
]

QUIZZES = [
    {
        "teacher_idx": t,
        "title": f"Quiz {q} - Teacher {t+1}",
        "description": f"Auto-generated quiz {q} for teacher {t+1}",
        "duration_minutes": 20 + (q % 3) * 5,
        "questions": [
            {
                "text": f"Sample Question {i}",
                "marks": 2,
                "answers": [
                    {"text": "Option A", "is_correct": False},
                    {"text": "Option B", "is_correct": True},
                    {"text": "Option C", "is_correct": False},
                    {"text": "Option D", "is_correct": False},
                ],
            }
            for i in range(1, 6)
        ],
    }
    for t in range(5)
    for q in range(1, 9)
]


# ---------------------------------------------------------------------------
# SEED FUNCTION
# ---------------------------------------------------------------------------

def seed(force: bool = False):
    print("Creating tables …")
    Base.metadata.create_all(bind=engine)

    db = SessionLocal()

    try:
        # ------------------------------------------------------------------ #
        # TRUNCATE DATA (KEEP ADMIN)                                         #
        # ------------------------------------------------------------------ #
        if db.query(User).first():
            if not force:
                print("Database already contains data — skipping.")
                return

            print("--force detected — truncating data (keeping admin)…")

            db.query(AttemptAnswer).delete()
            db.query(QuizAttempt).delete()
            db.query(QuizAssignment).delete()
            db.query(Answer).delete()
            db.query(Question).delete()
            db.query(Quiz).delete()

            db.query(User).filter(User.role != "admin").delete()
            db.commit()

            # Reset auto increment counters (only exists after first insert)
            has_seq = db.execute(
                text("SELECT count(*) FROM sqlite_master WHERE type='table' AND name='sqlite_sequence'")
            ).scalar()
            if has_seq:
                db.execute(text("DELETE FROM sqlite_sequence"))
            db.commit()

            print("Data truncated.")

        # ------------------------------------------------------------------ #
        # ENSURE ADMIN                                                       #
        # ------------------------------------------------------------------ #
        print("Ensuring admin exists …")

        admin = db.query(User).filter(User.username == "admin").first()

        if not admin:
            admin = User(
                username="admin",
                password=get_password_hash("admin"),
                role="admin",
                first_name="Admin",
                last_name="User",
                email="admin@example.com",
            )
            db.add(admin)
            db.commit()
            print("Admin created.")
        else:
            print("Admin already exists.")

        # ------------------------------------------------------------------ #
        # USERS                                                              #
        # ------------------------------------------------------------------ #
        print("Seeding teachers and students …")

        default_pw = get_password_hash("1100")

        teacher_objs = []
        for t in TEACHERS:
            u = User(**t, password=default_pw, role="teacher")
            db.add(u)
            teacher_objs.append(u)

        student_objs = []
        for s in STUDENTS:
            u = User(**s, password=default_pw, role="student")
            db.add(u)
            student_objs.append(u)

        db.flush()

        # ------------------------------------------------------------------ #
        # QUIZZES + QUESTIONS + ANSWERS                                      #
        # ------------------------------------------------------------------ #
        print("Seeding quizzes …")

        for qdata in QUIZZES:
            teacher = teacher_objs[qdata["teacher_idx"]]

            quiz = Quiz(
                title=qdata["title"],
                description=qdata["description"],
                duration_minutes=qdata["duration_minutes"],
                teacher_id=teacher.id,
            )
            db.add(quiz)
            db.flush()

            for qrow in qdata["questions"]:
                question = Question(
                    quiz_id=quiz.id,
                    question_text=qrow["text"],
                    marks=qrow["marks"],
                )
                db.add(question)
                db.flush()

                for arow in qrow["answers"]:
                    db.add(
                        Answer(
                            question_id=question.id,
                            answer_text=arow["text"],
                            is_correct=arow["is_correct"],
                        )
                    )

        db.commit()

        print("\n✅ Seed complete!\n")
        print("Admin → admin / admin")
        print("Teachers → teacher_1 to teacher_5 / 1100")
        print("Students → student_001 to student_100 / 1100")

    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


if __name__ == "__main__":
    import sys
    seed(force="--force" in sys.argv)