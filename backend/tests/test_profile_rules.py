import unittest
from types import SimpleNamespace
from unittest import mock

from routers import profile


class FirstGameRulesTests(unittest.TestCase):
    def test_unplayed_user_is_prompted_to_read_rules(self):
        user = SimpleNamespace(id=1, rules_acknowledged=False)
        db = mock.Mock()
        with mock.patch.object(
            profile.game_service,
            "get_user_stats",
            return_value={"games_played": 0},
        ):
            status = profile.get_rules_status(db, user)

        self.assertEqual(status, {"show_rules": True})
        db.commit.assert_not_called()

    def test_user_with_finished_games_is_not_prompted(self):
        user = SimpleNamespace(id=1, rules_acknowledged=False)
        db = mock.Mock()
        with mock.patch.object(
            profile.game_service,
            "get_user_stats",
            return_value={"games_played": 1},
        ):
            status = profile.get_rules_status(db, user)

        self.assertEqual(status, {"show_rules": False})
        self.assertFalse(user.rules_acknowledged)
        db.commit.assert_not_called()

    def test_reading_rules_is_persisted_for_account(self):
        user = SimpleNamespace(rules_acknowledged=False)
        db = mock.Mock()

        response = profile.mark_rules_seen(db, user)

        self.assertEqual(response, {"message": "Zasady oznaczono jako przeczytane"})
        self.assertTrue(user.rules_acknowledged)
        db.commit.assert_called_once()
