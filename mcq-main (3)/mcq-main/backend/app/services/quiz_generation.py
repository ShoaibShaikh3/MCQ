import json
from typing import Any
from urllib import error, request

from app.core.config import settings


class QuizGenerationError(RuntimeError):
    pass


def _extract_json_object(raw_text: str) -> dict[str, Any]:
    text = raw_text.strip()
    first = text.find("{")
    last = text.rfind("}")
    if first == -1 or last == -1 or last <= first:
        raise QuizGenerationError("OpenAI returned non-JSON output")

    try:
        payload = json.loads(text[first : last + 1])
    except json.JSONDecodeError as exc:
        raise QuizGenerationError("OpenAI returned invalid JSON") from exc

    if not isinstance(payload, dict):
        raise QuizGenerationError("OpenAI response is not a JSON object")
    return payload


def _extract_structured_payload(response_payload: dict[str, Any]) -> dict[str, Any]:
    output = response_payload.get("output")
    if isinstance(output, list):
        for item in output:
            if not isinstance(item, dict):
                continue
            content_list = item.get("content")
            if not isinstance(content_list, list):
                continue
            for content in content_list:
                if not isinstance(content, dict):
                    continue

                json_obj = content.get("json")
                if isinstance(json_obj, dict):
                    return json_obj

                text = content.get("text")
                if isinstance(text, str) and text.strip():
                    return _extract_json_object(text)

    output_text = response_payload.get("output_text")
    if isinstance(output_text, str) and output_text.strip():
        return _extract_json_object(output_text)

    raise QuizGenerationError("OpenAI returned empty structured output")


def generate_quiz_draft(topic: str) -> dict[str, Any]:
    topic = " ".join(topic.split())
    if not topic:
        raise QuizGenerationError("Topic is required")

    if not settings.OPENAI_API_KEY:
        raise QuizGenerationError("OPENAI_API_KEY is not configured")

    prompt = (
        "Generate a quiz draft for the topic below. "
        "Return ONLY JSON with keys: title, description, duration_minutes, questions. "
        "questions must contain exactly 10 multiple-choice questions. "
        "Each question must have: question_text, options(A/B/C/D), correct_answer (A/B/C/D), marks (1-5). "
        "Questions must be topic-specific and varied (definition, application, scenario, best-practice, misconception). "
        "Topic: "
        f"{topic}"
    )

    body = {
        "model": settings.OPENAI_MODEL,
        "input": [
            {
                "role": "system",
                "content": "You are an expert educator. Return only strict JSON.",
            },
            {"role": "user", "content": prompt},
        ],
        "text": {
            "format": {
                "type": "json_schema",
                "name": "quiz_metadata",
                "strict": True,
                "schema": {
                    "type": "object",
                    "additionalProperties": False,
                    "required": ["title", "description", "duration_minutes", "questions"],
                    "properties": {
                        "title": {"type": "string"},
                        "description": {"type": "string"},
                        "duration_minutes": {"type": "integer", "minimum": 5, "maximum": 120},
                        "questions": {
                            "type": "array",
                            "minItems": 10,
                            "maxItems": 10,
                            "items": {
                                "type": "object",
                                "additionalProperties": False,
                                "required": ["question_text", "options", "correct_answer", "marks"],
                                "properties": {
                                    "question_text": {"type": "string"},
                                    "options": {
                                        "type": "object",
                                        "additionalProperties": False,
                                        "required": ["A", "B", "C", "D"],
                                        "properties": {
                                            "A": {"type": "string"},
                                            "B": {"type": "string"},
                                            "C": {"type": "string"},
                                            "D": {"type": "string"},
                                        },
                                    },
                                    "correct_answer": {"type": "string", "enum": ["A", "B", "C", "D"]},
                                    "marks": {"type": "integer", "minimum": 1, "maximum": 5},
                                },
                            },
                        },
                    },
                },
            }
        },
    }

    req = request.Request(
        url="https://api.openai.com/v1/responses",
        data=json.dumps(body).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {settings.OPENAI_API_KEY}",
            "Content-Type": "application/json",
        },
        method="POST",
    )

    try:
        with request.urlopen(req, timeout=30) as resp:
            raw = resp.read().decode("utf-8")
    except error.HTTPError as exc:
        detail = exc.read().decode("utf-8", errors="ignore")
        raise QuizGenerationError(f"OpenAI API error: {detail or exc.reason}") from exc
    except error.URLError as exc:
        raise QuizGenerationError(f"OpenAI API connection failed: {exc.reason}") from exc

    try:
        response_payload = json.loads(raw)
    except json.JSONDecodeError as exc:
        raise QuizGenerationError("OpenAI API returned invalid response JSON") from exc

    generated = _extract_structured_payload(response_payload)
    title = str(generated.get("title", "")).strip()
    description = str(generated.get("description", "")).strip()
    duration_minutes = generated.get("duration_minutes", 20)
    questions = generated.get("questions")

    if not title:
        title = f"{topic}: Practice Quiz"
    if not description:
        description = f"A quiz covering the core ideas and application of {topic}."
    if not isinstance(duration_minutes, int):
        duration_minutes = 20
    if not isinstance(questions, list) or len(questions) != 10:
        raise QuizGenerationError("OpenAI returned invalid questions payload")

    normalized_questions: list[dict[str, Any]] = []
    for row in questions:
        if not isinstance(row, dict):
            raise QuizGenerationError("OpenAI returned invalid question payload")

        options = row.get("options")
        if not isinstance(options, dict):
            raise QuizGenerationError("OpenAI returned invalid options payload")

        normalized_options = {
            "A": str(options.get("A", "")).strip(),
            "B": str(options.get("B", "")).strip(),
            "C": str(options.get("C", "")).strip(),
            "D": str(options.get("D", "")).strip(),
        }
        if not all(normalized_options.values()):
            raise QuizGenerationError("OpenAI returned empty option text")

        question_text = str(row.get("question_text", "")).strip()
        if not question_text:
            raise QuizGenerationError("OpenAI returned empty question_text")

        correct_answer = str(row.get("correct_answer", "")).strip().upper()
        if correct_answer not in {"A", "B", "C", "D"}:
            raise QuizGenerationError("OpenAI returned invalid correct_answer")

        marks = row.get("marks", 1)
        if not isinstance(marks, int):
            marks = 1

        normalized_questions.append(
            {
                "question_text": question_text,
                "options": normalized_options,
                "correct_answer": correct_answer,
                "marks": max(1, min(5, marks)),
            }
        )

    return {
        "title": title,
        "description": description,
        "duration_minutes": max(5, min(120, duration_minutes)),
        "questions": normalized_questions,
    }
