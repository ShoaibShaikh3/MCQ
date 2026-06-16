from datetime import datetime, timedelta, timezone

from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from app.models.attempt import AttemptAnswer, QuizAssignment, QuizAttempt
from app.models.exam import Quiz
from app.models.question import Answer, Question
from app.models.user import User


def create_quiz(
    db: Session,
    title: str,
    description: str | None,
    duration_minutes: int,
    teacher_id: int,
) -> Quiz:
    quiz = Quiz(
        title=title,
        description=description,
        duration_minutes=duration_minutes,
        teacher_id=teacher_id,
    )
    db.add(quiz)
    db.commit()
    db.refresh(quiz)
    return quiz


def update_quiz(
    db: Session,
    quiz_id: int,
    title: str,
    description: str | None,
    duration_minutes: int,
    teacher_id: int,
) -> Quiz:
    quiz = db.query(Quiz).filter(Quiz.id == quiz_id).first()
    if not quiz:
        raise LookupError("Quiz not found")
    if quiz.teacher_id != teacher_id:
        raise PermissionError("You can only update your own quiz")

    quiz.title = title
    quiz.description = description
    quiz.duration_minutes = duration_minutes
    db.add(quiz)
    db.commit()
    db.refresh(quiz)
    return quiz


def delete_quiz(
    db: Session,
    quiz_id: int,
    teacher_id: int,
) -> None:
    quiz = db.query(Quiz).filter(Quiz.id == quiz_id).first()
    if not quiz:
        raise LookupError("Quiz not found")
    if quiz.teacher_id != teacher_id:
        raise PermissionError("You can only delete your own quiz")

    question_ids = [row.id for row in db.query(Question.id).filter(Question.quiz_id == quiz_id).all()]
    attempt_ids = [row.id for row in db.query(QuizAttempt.id).filter(QuizAttempt.quiz_id == quiz_id).all()]

    if attempt_ids or question_ids:
        attempt_answer_query = db.query(AttemptAnswer)
        conditions = []
        if attempt_ids:
            conditions.append(AttemptAnswer.attempt_id.in_(attempt_ids))
        if question_ids:
            conditions.append(AttemptAnswer.question_id.in_(question_ids))
        attempt_answer_query.filter(or_(*conditions)).delete(synchronize_session=False)

    db.query(QuizAttempt).filter(QuizAttempt.quiz_id == quiz_id).delete(synchronize_session=False)
    db.query(Answer).filter(Answer.question_id.in_(question_ids)).delete(synchronize_session=False)
    db.query(Question).filter(Question.quiz_id == quiz_id).delete(synchronize_session=False)
    db.query(QuizAssignment).filter(QuizAssignment.quiz_id == quiz_id).delete(synchronize_session=False)
    db.delete(quiz)
    db.commit()


def get_quizzes_by_teacher_id(db: Session, teacher_id: int) -> list[Quiz]:
    return db.query(Quiz).filter(Quiz.teacher_id == teacher_id).order_by(Quiz.id.asc()).all()


def get_questions_by_quiz_id(db: Session, quiz_id: int, teacher_id: int) -> list[Question]:
    quiz = db.query(Quiz).filter(Quiz.id == quiz_id).first()
    if not quiz:
        raise LookupError("Quiz not found")
    if quiz.teacher_id != teacher_id:
        raise PermissionError("You can only view questions from your own quiz")

    return db.query(Question).filter(Question.quiz_id == quiz_id).order_by(Question.id.asc()).all()


def add_question_to_quiz(
    db: Session,
    quiz_id: int,
    question_text: str,
    marks: int,
    teacher_id: int,
) -> Question:
    quiz = db.query(Quiz).filter(Quiz.id == quiz_id).first()
    if not quiz:
        raise LookupError("Quiz not found")
    if quiz.teacher_id != teacher_id:
        raise PermissionError("You can only add questions to your own quiz")

    question = Question(
        quiz_id=quiz_id,
        question_text=question_text,
        marks=marks,
    )
    db.add(question)
    db.commit()
    db.refresh(question)
    return question


def update_question(
    db: Session,
    question_id: int,
    question_text: str,
    marks: int,
    teacher_id: int,
) -> Question:
    question = db.query(Question).filter(Question.id == question_id).first()
    if not question:
        raise LookupError("Question not found")

    quiz = db.query(Quiz).filter(Quiz.id == question.quiz_id).first()
    if not quiz:
        raise LookupError("Quiz not found")
    if quiz.teacher_id != teacher_id:
        raise PermissionError("You can only update questions in your own quiz")

    question.question_text = question_text
    question.marks = marks
    db.add(question)
    db.commit()
    db.refresh(question)
    return question


def add_answer_to_question(
    db: Session,
    question_id: int,
    answer_text: str,
    is_correct: bool,
    teacher_id: int,
) -> Answer:
    question = db.query(Question).filter(Question.id == question_id).first()
    if not question:
        raise LookupError("Question not found")

    quiz = db.query(Quiz).filter(Quiz.id == question.quiz_id).first()
    if not quiz:
        raise LookupError("Quiz not found")
    if quiz.teacher_id != teacher_id:
        raise PermissionError("You can only add answers to questions in your own quiz")

    answer = Answer(
        question_id=question_id,
        answer_text=answer_text,
        is_correct=is_correct,
    )
    db.add(answer)
    db.commit()
    db.refresh(answer)
    return answer


def get_answers_by_question_id(db: Session, question_id: int, teacher_id: int) -> list[Answer]:
    question = db.query(Question).filter(Question.id == question_id).first()
    if not question:
        raise LookupError("Question not found")

    quiz = db.query(Quiz).filter(Quiz.id == question.quiz_id).first()
    if not quiz:
        raise LookupError("Quiz not found")
    if quiz.teacher_id != teacher_id:
        raise PermissionError("You can only view answers in your own quiz")

    return db.query(Answer).filter(Answer.question_id == question_id).order_by(Answer.id.asc()).all()


def update_answer(
    db: Session,
    answer_id: int,
    answer_text: str,
    is_correct: bool,
    teacher_id: int,
) -> Answer:
    answer = db.query(Answer).filter(Answer.id == answer_id).first()
    if not answer:
        raise LookupError("Answer not found")

    question = db.query(Question).filter(Question.id == answer.question_id).first()
    if not question:
        raise LookupError("Question not found")

    quiz = db.query(Quiz).filter(Quiz.id == question.quiz_id).first()
    if not quiz:
        raise LookupError("Quiz not found")
    if quiz.teacher_id != teacher_id:
        raise PermissionError("You can only update answers in your own quiz")

    answer.answer_text = answer_text
    answer.is_correct = is_correct
    db.add(answer)
    db.commit()
    db.refresh(answer)
    return answer


def assign_quiz_to_students(
    db: Session,
    quiz_id: int,
    teacher_id: int,
    student_ids: list[int],
) -> tuple[list[QuizAssignment], list[int], list[int]]:
    quiz = db.query(Quiz).filter(Quiz.id == quiz_id).first()
    if not quiz:
        raise LookupError("Quiz not found")
    if quiz.teacher_id != teacher_id:
        raise PermissionError("You can only assign your own quiz")

    unique_student_ids = list(dict.fromkeys(student_ids))
    students = db.query(User).filter(User.id.in_(unique_student_ids), User.role == "student").all()
    found_student_ids = {student.id for student in students}
    missing_student_ids = [student_id for student_id in unique_student_ids if student_id not in found_student_ids]
    if missing_student_ids:
        raise LookupError(f"Students not found: {missing_student_ids}")

    existing_assignments = (
        db.query(QuizAssignment)
        .filter(
            QuizAssignment.quiz_id == quiz_id,
            QuizAssignment.student_id.in_(unique_student_ids),
        )
        .all()
    )
    existing_student_ids = {assignment.student_id for assignment in existing_assignments}
    already_assigned = [student_id for student_id in unique_student_ids if student_id in existing_student_ids]

    to_create_ids = [student_id for student_id in unique_student_ids if student_id not in existing_student_ids]
    created_assignments: list[QuizAssignment] = []

    for student_id in to_create_ids:
        assignment = QuizAssignment(
            quiz_id=quiz_id,
            student_id=student_id,
            teacher_id=teacher_id,
        )
        db.add(assignment)
        created_assignments.append(assignment)

    if created_assignments:
        db.commit()
        for assignment in created_assignments:
            db.refresh(assignment)

    return created_assignments, to_create_ids, already_assigned


def get_assigned_quizzes_by_student_id(db: Session, student_id: int) -> list[dict]:
    student = db.query(User).filter(User.id == student_id, User.role == "student").first()
    if not student:
        raise LookupError("Student not found")

    rows = (
        db.query(
            Quiz.id,
            Quiz.title,
            Quiz.description,
            Quiz.duration_minutes,
            Quiz.teacher_id,
            func.count(Question.id).label("questions_count"),
        )
        .join(QuizAssignment, QuizAssignment.quiz_id == Quiz.id)
        .outerjoin(
            QuizAttempt,
            (QuizAttempt.quiz_id == Quiz.id) & (QuizAttempt.student_id == student_id),
        )
        .outerjoin(Question, Question.quiz_id == Quiz.id)
        .filter(QuizAssignment.student_id == student_id)
        .filter(
            (QuizAttempt.id.is_(None)) | (QuizAttempt.status == "in_progress")
        )
        .group_by(Quiz.id, Quiz.title, Quiz.description, Quiz.duration_minutes, Quiz.teacher_id)
        .order_by(func.max(QuizAssignment.assigned_at).desc(), Quiz.id.desc())
        .all()
    )
    return [
        {
            "id": row.id,
            "title": row.title,
            "description": row.description,
            "duration_minutes": row.duration_minutes,
            "teacher_id": row.teacher_id,
            "questions_count": row.questions_count,
        }
        for row in rows
    ]


def get_completed_quiz_results_by_student_id(db: Session, student_id: int) -> list[dict]:
    student = db.query(User).filter(User.id == student_id, User.role == "student").first()
    if not student:
        raise LookupError("Student not found")

    rows = (
        db.query(
            QuizAttempt.id.label("attempt_id"),
            Quiz.id.label("quiz_id"),
            Quiz.title,
            Quiz.description,
            Quiz.duration_minutes,
            QuizAttempt.status,
            QuizAttempt.score_obtained,
            QuizAttempt.total_marks_snapshot,
            QuizAttempt.submitted_at,
            func.count(Question.id).label("questions_count"),
        )
        .join(Quiz, Quiz.id == QuizAttempt.quiz_id)
        .outerjoin(Question, Question.quiz_id == Quiz.id)
        .filter(
            QuizAttempt.student_id == student_id,
            QuizAttempt.status.in_(["submitted", "auto_submitted", "evaluated"]),
        )
        .group_by(
            QuizAttempt.id,
            Quiz.id,
            Quiz.title,
            Quiz.description,
            Quiz.duration_minutes,
            QuizAttempt.status,
            QuizAttempt.score_obtained,
            QuizAttempt.total_marks_snapshot,
            QuizAttempt.submitted_at,
        )
        .order_by(QuizAttempt.submitted_at.desc(), QuizAttempt.id.desc())
        .all()
    )

    return [
        {
            "attempt_id": row.attempt_id,
            "quiz_id": row.quiz_id,
            "title": row.title,
            "description": row.description,
            "duration_minutes": row.duration_minutes,
            "questions_count": row.questions_count,
            "status": row.status,
            "score_obtained": row.score_obtained or 0,
            "total_marks": row.total_marks_snapshot or 0,
            "submitted_at": row.submitted_at,
        }
        for row in rows
    ]


def get_student_attempt_detail(
    db: Session,
    attempt_id: int,
    student_id: int,
) -> dict:
    attempt = (
        db.query(QuizAttempt)
        .filter(QuizAttempt.id == attempt_id, QuizAttempt.student_id == student_id)
        .first()
    )
    if not attempt:
        raise LookupError("Attempt not found")
    if attempt.status == "in_progress":
        raise ValueError("Attempt not submitted yet")

    quiz = db.query(Quiz).filter(Quiz.id == attempt.quiz_id).first()
    if not quiz:
        raise LookupError("Quiz not found")

    questions = db.query(Question).filter(Question.quiz_id == quiz.id).order_by(Question.id.asc()).all()
    attempt_answers = (
        db.query(AttemptAnswer)
        .filter(AttemptAnswer.attempt_id == attempt.id)
        .order_by(AttemptAnswer.id.asc())
        .all()
    )
    attempt_answer_map = {row.question_id: row for row in attempt_answers}

    question_details: list[dict] = []
    for question in questions:
        attempt_answer = attempt_answer_map.get(question.id)

        selected_answer_text: str | None = None
        if attempt_answer and attempt_answer.selected_answer_id:
            selected_answer = db.query(Answer).filter(Answer.id == attempt_answer.selected_answer_id).first()
            selected_answer_text = selected_answer.answer_text if selected_answer else None

        correct_answer = (
            db.query(Answer).filter(Answer.question_id == question.id, Answer.is_correct.is_(True)).first()
        )
        correct_answer_text = correct_answer.answer_text if correct_answer else None

        question_details.append(
            {
                "question_id": question.id,
                "question_text": question.question_text,
                "selected_answer": selected_answer_text,
                "correct_answer": correct_answer_text,
                "is_correct": attempt_answer.is_correct if attempt_answer else False,
                "marks_awarded": attempt_answer.marks_awarded if attempt_answer else 0,
                "max_marks": question.marks,
            }
        )

    return {
        "attempt_id": attempt.id,
        "quiz_id": quiz.id,
        "title": quiz.title,
        "description": quiz.description,
        "status": attempt.status,
        "score_obtained": attempt.score_obtained or 0,
        "total_marks": attempt.total_marks_snapshot or sum(question.marks for question in questions),
        "submitted_at": attempt.submitted_at,
        "questions": question_details,
    }


def get_quiz_assignment_status(db: Session, quiz_id: int, teacher_id: int) -> list[dict]:
    quiz = db.query(Quiz).filter(Quiz.id == quiz_id).first()
    if not quiz:
        raise LookupError("Quiz not found")
    if quiz.teacher_id != teacher_id:
        raise PermissionError("You can only view status for your own quiz")

    assignments = (
        db.query(QuizAssignment)
        .filter(QuizAssignment.quiz_id == quiz_id)
        .order_by(QuizAssignment.assigned_at.asc())
        .all()
    )

    status_rows: list[dict] = []
    for assignment in assignments:
        student = db.query(User).filter(User.id == assignment.student_id).first()
        if not student:
            continue

        attempt = (
            db.query(QuizAttempt)
            .filter(
                QuizAttempt.quiz_id == quiz_id,
                QuizAttempt.student_id == assignment.student_id,
            )
            .first()
        )
        has_attempted = attempt is not None
        status_rows.append(
            {
                "student_id": student.id,
                "first_name": student.first_name,
                "last_name": student.last_name,
                "email": student.email,
                "status": "attempted" if has_attempted else "not_attempted",
            }
        )

    return status_rows


def get_teacher_quiz_attempt_detail(
    db: Session,
    quiz_id: int,
    student_id: int,
    teacher_id: int,
) -> dict:
    quiz = db.query(Quiz).filter(Quiz.id == quiz_id).first()
    if not quiz:
        raise LookupError("Quiz not found")
    if quiz.teacher_id != teacher_id:
        raise PermissionError("You can only view details for your own quiz")

    student = db.query(User).filter(User.id == student_id, User.role == "student").first()
    if not student:
        raise LookupError("Student not found")

    attempt = (
        db.query(QuizAttempt)
        .filter(QuizAttempt.quiz_id == quiz_id, QuizAttempt.student_id == student_id)
        .first()
    )
    if not attempt:
        raise LookupError("Attempt not found for this student")

    questions = db.query(Question).filter(Question.quiz_id == quiz_id).order_by(Question.id.asc()).all()
    attempt_answers = (
        db.query(AttemptAnswer)
        .filter(AttemptAnswer.attempt_id == attempt.id)
        .order_by(AttemptAnswer.id.asc())
        .all()
    )
    attempt_answer_map = {row.question_id: row for row in attempt_answers}

    question_details: list[dict] = []
    for question in questions:
        attempt_answer = attempt_answer_map.get(question.id)

        selected_answer_text: str | None = None
        if attempt_answer and attempt_answer.selected_answer_id:
            selected_answer = db.query(Answer).filter(Answer.id == attempt_answer.selected_answer_id).first()
            selected_answer_text = selected_answer.answer_text if selected_answer else None

        correct_answer = (
            db.query(Answer).filter(Answer.question_id == question.id, Answer.is_correct.is_(True)).first()
        )
        correct_answer_text = correct_answer.answer_text if correct_answer else None

        question_details.append(
            {
                "question_id": question.id,
                "question_text": question.question_text,
                "selected_answer": selected_answer_text,
                "correct_answer": correct_answer_text,
                "is_correct": attempt_answer.is_correct if attempt_answer else False,
                "marks_awarded": attempt_answer.marks_awarded if attempt_answer else 0,
                "max_marks": question.marks,
            }
        )

    return {
        "student_id": student.id,
        "first_name": student.first_name,
        "last_name": student.last_name,
        "email": student.email,
        "quiz_id": quiz_id,
        "attempt_id": attempt.id,
        "status": attempt.status,
        "score_obtained": attempt.score_obtained,
        "total_marks": attempt.total_marks_snapshot,
        "submitted_at": attempt.submitted_at,
        "questions": question_details,
    }


def get_students_assigned_to_teacher_quizzes(db: Session, teacher_id: int) -> list[User]:
    students = (
        db.query(User)
        .join(QuizAssignment, QuizAssignment.student_id == User.id)
        .filter(
            QuizAssignment.teacher_id == teacher_id,
            User.role == "student",
        )
        .distinct()
        .order_by(User.id.asc())
        .all()
    )
    return students


def get_teacher_student_assigned_quiz_reports(
    db: Session,
    teacher_id: int,
    student_id: int,
) -> list[dict]:
    student = db.query(User).filter(User.id == student_id, User.role == "student").first()
    if not student:
        raise LookupError("Student not found")

    rows = (
        db.query(
            Quiz.id.label("quiz_id"),
            Quiz.title,
            Quiz.description,
            func.count(Question.id).label("questions_count"),
            func.max(QuizAttempt.id).label("attempt_id"),
        )
        .join(QuizAssignment, QuizAssignment.quiz_id == Quiz.id)
        .outerjoin(
            QuizAttempt,
            (QuizAttempt.quiz_id == Quiz.id) & (QuizAttempt.student_id == student_id),
        )
        .outerjoin(Question, Question.quiz_id == Quiz.id)
        .filter(
            QuizAssignment.teacher_id == teacher_id,
            QuizAssignment.student_id == student_id,
        )
        .group_by(Quiz.id, Quiz.title, Quiz.description)
        .order_by(Quiz.id.desc())
        .all()
    )

    return [
        {
            "quiz_id": row.quiz_id,
            "title": row.title,
            "description": row.description,
            "questions_count": row.questions_count,
            "attempted_status": "attempted" if row.attempt_id is not None else "not_attempted",
        }
        for row in rows
    ]


def start_quiz_attempt(db: Session, quiz_id: int, student_id: int) -> dict:
    quiz = db.query(Quiz).filter(Quiz.id == quiz_id).first()
    if not quiz:
        raise LookupError("Quiz not found")

    assignment = (
        db.query(QuizAssignment)
        .filter(QuizAssignment.quiz_id == quiz_id, QuizAssignment.student_id == student_id)
        .first()
    )
    if not assignment:
        raise PermissionError("Quiz is not assigned to this student")

    attempt = (
        db.query(QuizAttempt)
        .filter(QuizAttempt.quiz_id == quiz_id, QuizAttempt.student_id == student_id)
        .first()
    )
    if attempt:
        if attempt.status in {"submitted", "auto_submitted", "evaluated"}:
            raise ValueError("Attempt already completed")

        if _is_expired(attempt.expires_at):
            _finalize_attempt(db=db, attempt=attempt, auto_submit=True)
            raise ValueError("Quiz timer expired and attempt was auto-submitted")

        return _build_start_attempt_response(db=db, quiz=quiz, attempt=attempt)

    now = _now_utc()
    expires_at = now + timedelta(minutes=quiz.duration_minutes)
    attempt = QuizAttempt(
        quiz_id=quiz_id,
        student_id=student_id,
        assignment_id=assignment.id,
        status="in_progress",
        started_at=now,
        expires_at=expires_at,
    )
    db.add(attempt)
    db.commit()
    db.refresh(attempt)
    return _build_start_attempt_response(db=db, quiz=quiz, attempt=attempt)


def save_attempt_answer(
    db: Session,
    attempt_id: int,
    student_id: int,
    question_id: int,
    selected_answer_id: int,
) -> None:
    attempt = _get_student_attempt(db=db, attempt_id=attempt_id, student_id=student_id)
    if attempt.status != "in_progress":
        raise ValueError("Attempt already submitted")
    if _is_expired(attempt.expires_at):
        _finalize_attempt(db=db, attempt=attempt, auto_submit=True)
        raise ValueError("Quiz timer expired and attempt was auto-submitted")

    question = db.query(Question).filter(Question.id == question_id).first()
    if not question or question.quiz_id != attempt.quiz_id:
        raise LookupError("Question not found for this quiz")

    answer = db.query(Answer).filter(Answer.id == selected_answer_id).first()
    if not answer or answer.question_id != question_id:
        raise LookupError("Answer not found for this question")

    attempt_answer = (
        db.query(AttemptAnswer)
        .filter(AttemptAnswer.attempt_id == attempt_id, AttemptAnswer.question_id == question_id)
        .first()
    )
    if attempt_answer:
        attempt_answer.selected_answer_id = selected_answer_id
    else:
        attempt_answer = AttemptAnswer(
            attempt_id=attempt_id,
            question_id=question_id,
            selected_answer_id=selected_answer_id,
        )
        db.add(attempt_answer)

    db.commit()


def submit_quiz_attempt(db: Session, attempt_id: int, student_id: int) -> dict:
    attempt = _get_student_attempt(db=db, attempt_id=attempt_id, student_id=student_id)
    if attempt.status in {"submitted", "auto_submitted", "evaluated"}:
        return get_attempt_result(db=db, attempt_id=attempt_id, student_id=student_id)

    auto_submit = _is_expired(attempt.expires_at)
    _finalize_attempt(db=db, attempt=attempt, auto_submit=auto_submit)
    return get_attempt_result(db=db, attempt_id=attempt_id, student_id=student_id)


def get_attempt_result(db: Session, attempt_id: int, student_id: int) -> dict:
    attempt = _get_student_attempt(db=db, attempt_id=attempt_id, student_id=student_id)
    if attempt.status == "in_progress":
        raise ValueError("Attempt not submitted yet")

    questions = db.query(Question).filter(Question.quiz_id == attempt.quiz_id).order_by(Question.id.asc()).all()
    question_map = {question.id: question for question in questions}
    attempt_answers = (
        db.query(AttemptAnswer).filter(AttemptAnswer.attempt_id == attempt.id).order_by(AttemptAnswer.id.asc()).all()
    )
    answer_map = {answer.question_id: answer for answer in attempt_answers}

    result_questions = []
    for question in questions:
        answer = answer_map.get(question.id)
        result_questions.append(
            {
                "question_id": question.id,
                "selected_answer_id": answer.selected_answer_id if answer else None,
                "is_correct": answer.is_correct if answer else False,
                "marks_awarded": answer.marks_awarded if answer else 0,
                "max_marks": question.marks,
            }
        )

    return {
        "attempt_id": attempt.id,
        "quiz_id": attempt.quiz_id,
        "status": attempt.status,
        "score_obtained": attempt.score_obtained or 0,
        "total_marks": attempt.total_marks_snapshot or sum(q.marks for q in question_map.values()),
        "submitted_at": attempt.submitted_at,
        "questions": result_questions,
    }


def _build_start_attempt_response(db: Session, quiz: Quiz, attempt: QuizAttempt) -> dict:
    questions = db.query(Question).filter(Question.quiz_id == quiz.id).order_by(Question.id.asc()).all()

    serialized_questions = []
    for question in questions:
        options = db.query(Answer).filter(Answer.question_id == question.id).order_by(Answer.id.asc()).all()
        serialized_questions.append(
            {
                "id": question.id,
                "question_text": question.question_text,
                "marks": question.marks,
                "options": [
                    {
                        "id": option.id,
                        "answer_text": option.answer_text,
                    }
                    for option in options
                ],
            }
        )

    expires_at = _ensure_utc(attempt.expires_at)
    started_at = _ensure_utc(attempt.started_at)
    remaining_seconds = max(int((expires_at - _now_utc()).total_seconds()), 0)
    return {
        "attempt_id": attempt.id,
        "quiz_id": quiz.id,
        "title": quiz.title,
        "description": quiz.description,
        "duration_minutes": quiz.duration_minutes,
        "started_at": started_at,
        "expires_at": expires_at,
        "remaining_seconds": remaining_seconds,
        "questions": serialized_questions,
    }


def _finalize_attempt(db: Session, attempt: QuizAttempt, auto_submit: bool) -> None:
    questions = db.query(Question).filter(Question.quiz_id == attempt.quiz_id).order_by(Question.id.asc()).all()
    question_ids = [question.id for question in questions]
    answers = (
        db.query(AttemptAnswer)
        .filter(AttemptAnswer.attempt_id == attempt.id, AttemptAnswer.question_id.in_(question_ids))
        .all()
    )
    answer_by_question_id = {answer.question_id: answer for answer in answers}

    total_marks = 0
    score_obtained = 0
    for question in questions:
        total_marks += question.marks
        correct_answer = (
            db.query(Answer)
            .filter(Answer.question_id == question.id, Answer.is_correct.is_(True))
            .first()
        )
        attempt_answer = answer_by_question_id.get(question.id)
        selected_answer_id = attempt_answer.selected_answer_id if attempt_answer else None
        is_correct = bool(correct_answer and selected_answer_id == correct_answer.id)
        marks_awarded = question.marks if is_correct else 0
        score_obtained += marks_awarded

        if attempt_answer:
            attempt_answer.is_correct = is_correct
            attempt_answer.marks_awarded = marks_awarded
        else:
            db.add(
                AttemptAnswer(
                    attempt_id=attempt.id,
                    question_id=question.id,
                    selected_answer_id=None,
                    is_correct=False,
                    marks_awarded=0,
                )
            )

    attempt.status = "auto_submitted" if auto_submit else "submitted"
    attempt.submitted_at = _now_utc()
    attempt.score_obtained = score_obtained
    attempt.total_marks_snapshot = total_marks
    db.add(attempt)
    db.commit()
    db.refresh(attempt)


def _get_student_attempt(db: Session, attempt_id: int, student_id: int) -> QuizAttempt:
    attempt = (
        db.query(QuizAttempt)
        .filter(QuizAttempt.id == attempt_id, QuizAttempt.student_id == student_id)
        .first()
    )
    if not attempt:
        raise LookupError("Attempt not found")
    return attempt


def _is_expired(expires_at: datetime) -> bool:
    return _now_utc() >= _ensure_utc(expires_at)


def _now_utc() -> datetime:
    return datetime.now(timezone.utc)


def _ensure_utc(value: datetime) -> datetime:
    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc)
