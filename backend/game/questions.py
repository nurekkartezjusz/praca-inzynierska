"""Pytania quizowe. Poprawne odpowiedzi nie opuszczają serwera."""

import json
import random
from dataclasses import dataclass
from pathlib import Path


@dataclass(frozen=True)
class Question:
    text: str
    answers: tuple[str, ...]
    correct: int
    id: str = ""

    def public(self) -> dict:
        return {"q": self.text, "a": list(self.answers)}


def _load_questions() -> tuple[tuple[Question, ...], tuple[Question, ...]]:
    source = Path(__file__).with_name("questions.json")
    data = json.loads(source.read_text(encoding="utf-8"))
    pools = []
    for pool_name in ("easy", "hard"):
        questions = []
        for index, row in enumerate(data[pool_name]):
            answers = tuple(row["a"])
            correct = row["c"]
            if not isinstance(row["q"], str) or not answers or type(correct) is not int or not 0 <= correct < len(answers):
                raise ValueError(f"Nieprawidłowe pytanie {pool_name}[{index}]")
            questions.append(Question(row["q"], answers, correct, f"{pool_name}-{index}"))
        pools.append(tuple(questions))
    return pools[0], pools[1]


EASY_QUESTIONS, HARD_QUESTIONS = _load_questions()

_BY_ID = {question.id: question for question in EASY_QUESTIONS + HARD_QUESTIONS}
REPEAT_CHANCE_PER_LUCK = 0.1
MAX_REPEAT_CHANCE = 0.5


def get_question(question_id: str) -> Question:
    return _BY_ID[question_id]


def pick_questions(
    klass: str,
    floor: int,
    count: int,
    rng: random.Random,
    seen_question_ids=(),
    luck: int = 0,
) -> list[Question]:
    """Pula trudna dla leniucha i na parterze (floor == 1), łatwa w pozostałych przypadkach."""
    pool = HARD_QUESTIONS if klass == "leniuch" or floor == 1 else EASY_QUESTIONS
    seen_ids = set(seen_question_ids)
    repeatable = [question for question in pool if question.id in seen_ids]
    repeat_chance = min(max(luck, 0) * REPEAT_CHANCE_PER_LUCK, MAX_REPEAT_CHANCE)
    if not repeatable:
        return rng.sample(pool, count)

    selected = []
    for _ in range(count):
        selected_ids = {question.id for question in selected}
        remaining = [question for question in pool if question.id not in selected_ids]
        repeat_options = [question for question in remaining if question.id in seen_ids]
        fresh_options = [question for question in remaining if question.id not in seen_ids]
        if repeat_options and fresh_options and rng.random() < repeat_chance:
            selected.append(rng.choice(repeat_options))
        elif fresh_options:
            selected.append(rng.choice(fresh_options))
        else:
            selected.append(rng.choice(remaining))
    return selected
