import random
import re
import json
import unittest
from pathlib import Path

from game import fields, questions, rules

ROOT = Path(__file__).resolve().parent.parent
FRONTEND = ROOT.parent / "frontend"


class BoardTests(unittest.TestCase):
    def test_board_matches_frontend_html(self):
        html = (FRONTEND / "plansza" / "index.html").read_text(encoding="utf-8")
        cells = re.findall(r'class="cell c(\d+) (\w+)"', html)
        self.assertEqual(len(cells), rules.BOARD_SIZE)
        for number, cell_type in cells:
            self.assertEqual(rules.CELL_TYPES[int(number)], cell_type, f"pole {number}")

    def test_floors(self):
        self.assertEqual([rules.get_floor(p) for p in (0, 49, 50, 83, 84, 101)], [1, 1, 2, 2, 3, 3])
        self.assertEqual(rules.get_floor("k25"), 1)

    def test_start_cells(self):
        for pos in (0, 50, 84):
            self.assertEqual(rules.get_cell_type(pos), "start")


class MovementTests(unittest.TestCase):
    def test_simple_move(self):
        self.assertEqual(rules.compute_move(0, 84, 3), ([85, 86, 87], 0))

    def test_wrap_on_top_floor_passes_start(self):
        self.assertEqual(rules.compute_move(0, 100, 3), ([101, 84, 85], 1))

    def test_wrap_on_middle_floor_passes_start(self):
        self.assertEqual(rules.compute_move(0, 82, 3), ([83, 50, 51], 1))

    def test_wrap_on_ground_floor_passes_start(self):
        self.assertEqual(rules.compute_move(30, 48, 3), ([49, 0, 1], 1))

    def test_ground_floor_end_without_enough_crystals_returns_to_middle_floor(self):
        self.assertEqual(rules.compute_move(14, 48, 3), ([49, 83, 50], 1))

    def test_going_down_with_enough_crystals_does_not_pass_start(self):
        path, passed = rules.compute_move(5, 100, 3)
        self.assertEqual((path, passed), ([101, 50, 51], 0))

    def test_going_down_to_ground_floor(self):
        path, passed = rules.compute_move(15, 82, 3)
        self.assertEqual((path, passed), ([83, 0, 1], 0))

    def test_tuition(self):
        self.assertEqual([rules.tuition_for_floor(f) for f in (1, 2, 3)], [3, 1, 1])


class QuestionTests(unittest.TestCase):
    class RepeatChanceRng(random.Random):
        def __init__(self, value):
            super().__init__(0)
            self.value = value

        def random(self):
            return self.value

        def choice(self, sequence):
            return sequence[0]

    def test_question_bank_is_editable_json_and_no_answer_key_is_in_client(self):
        data = json.loads((ROOT / "game" / "questions.json").read_text(encoding="utf-8"))
        minimum_pool_size = max(fields.QUIZ_QUESTIONS_PER_CELL.values())
        for pool_name in ("easy", "hard"):
            with self.subTest(pool=pool_name):
                self.assertGreaterEqual(len(data[pool_name]), minimum_pool_size)
        script = (FRONTEND / "plansza" / "script.js").read_text(encoding="utf-8")
        self.assertNotIn("var EASY_QUESTIONS", script)
        self.assertNotIn("var HARD_QUESTIONS", script)

    def test_public_view_hides_correct_answer(self):
        for question in questions.EASY_QUESTIONS + questions.HARD_QUESTIONS:
            self.assertEqual(set(question.public()), {"q", "a"})
            self.assertLess(question.correct, len(question.answers))

    def test_pool_selection(self):
        rng = random.Random(1)
        self.assertTrue(all(q in questions.HARD_QUESTIONS for q in questions.pick_questions("leniuch", 3, 2, rng)))
        self.assertTrue(all(q in questions.HARD_QUESTIONS for q in questions.pick_questions("madrala", 1, 2, rng)))
        self.assertTrue(all(q in questions.EASY_QUESTIONS for q in questions.pick_questions("madrala", 3, 2, rng)))

    def test_questions_are_distinct(self):
        picked = questions.pick_questions("madrala", 3, 2, random.Random(2))
        self.assertEqual(len(set(picked)), 2)

    def test_luck_increases_repeat_chance_up_to_fifty_percent(self):
        pool = questions.EASY_QUESTIONS
        seen = [pool[-1].id]
        selected = questions.pick_questions(
            "madrala", 3, 1, self.RepeatChanceRng(0), seen, luck=0
        )
        self.assertNotEqual(selected[0].id, pool[-1].id)

        selected = questions.pick_questions(
            "madrala", 3, 1, self.RepeatChanceRng(0.49), seen, luck=5
        )
        self.assertEqual(selected[0].id, pool[-1].id)

        selected = questions.pick_questions(
            "madrala", 3, 1, self.RepeatChanceRng(0.5), seen, luck=5
        )
        self.assertNotEqual(selected[0].id, pool[-1].id)

        selected = questions.pick_questions(
            "madrala", 3, 1, self.RepeatChanceRng(0.75), seen, luck=10
        )
        self.assertNotEqual(selected[0].id, pool[-1].id)


if __name__ == "__main__":
    unittest.main()
