import unittest

from fastapi import HTTPException
from sqlalchemy import create_engine
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.ext.compiler import compiles
from sqlalchemy.orm import sessionmaker

from models import GameInvitation, GameInvitationStatus, GameSession, User
from routers import game_invitations


@compiles(JSONB, "sqlite")
def compile_jsonb_for_sqlite(element, compiler, **kwargs):
    return "JSON"


class GameInvitationCancellationTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine("sqlite:///:memory:")
        for table in (User.__table__, GameInvitation.__table__, GameSession.__table__):
            table.create(self.engine)
        self.db = sessionmaker(bind=self.engine)()
        self.host = User(username="host", email="host@example.test")
        self.first = User(username="first", email="first@example.test")
        self.second = User(username="second", email="second@example.test")
        self.db.add_all([self.host, self.first, self.second])
        self.db.flush()
        self.root = GameInvitation(
            inviter_id=self.host.id, invitee_id=self.first.id,
            game_type="wielka-studencka-batalla", status=GameInvitationStatus.PENDING,
        )
        self.db.add(self.root)
        self.db.flush()
        self.child = GameInvitation(
            inviter_id=self.host.id, invitee_id=self.second.id, room_id=self.root.id,
            game_type=self.root.game_type, status=GameInvitationStatus.PENDING,
        )
        self.db.add(self.child)
        self.db.commit()

    def tearDown(self):
        self.db.close()
        self.engine.dispose()

    def test_cancel_one_invitation_preserves_room_and_other_pending_invitation(self):
        room = game_invitations.get_game_room(self.root.id, self.db, self.host)
        self.assertEqual({row["id"] for row in room["pending"]}, {self.root.id, self.child.id})
        game_invitations.cancel_game_invitation(self.root.id, self.db, self.host)
        room = game_invitations.get_game_room(self.root.id, self.db, self.host)
        self.assertEqual([row["id"] for row in room["pending"]], [self.child.id])
        self.assertEqual(game_invitations.get_received_game_invitations(self.db, self.first), [])
        self.assertEqual(len(game_invitations.get_received_game_invitations(self.db, self.second)), 1)

    def test_only_sender_can_cancel_and_terminal_status_cannot_be_overwritten(self):
        with self.assertRaises(HTTPException) as error:
            game_invitations.cancel_game_invitation(self.root.id, self.db, self.first)
        self.assertEqual(error.exception.status_code, 403)
        game_invitations.cancel_game_invitation(self.root.id, self.db, self.host)
        for action in (game_invitations.accept_game_invitation, game_invitations.decline_game_invitation):
            with self.assertRaises(HTTPException) as error:
                action(self.root.id, self.db, self.first)
            self.assertEqual(error.exception.status_code, 400)
        game_invitations.accept_game_invitation(self.child.id, self.db, self.second)
        with self.assertRaises(HTTPException) as error:
            game_invitations.cancel_game_invitation(self.child.id, self.db, self.host)
        self.assertEqual(error.exception.status_code, 400)
        self.db.refresh(self.root)
        self.db.refresh(self.child)
        self.assertEqual(self.root.status, GameInvitationStatus.EXPIRED)
        self.assertEqual(self.child.status, GameInvitationStatus.ACCEPTED)

    def test_resuming_room_after_root_invitation_cancelled(self):
        game_invitations.cancel_game_invitation(self.root.id, self.db, self.host)
        game_invitations.accept_game_invitation(self.child.id, self.db, self.second)
        self.db.add(GameSession(
            invitation_id=self.root.id, state={"gameOver": False}, phase="awaiting_roll",
            resume_data={}, status="active", version=1,
        ))
        self.db.commit()
        for user in (self.host, self.second):
            result = game_invitations.get_resumable_game(self.root.id, self.db, user)
            self.assertEqual(result["invitation_id"], self.root.id)
        result = game_invitations.get_resumable_game(self.root.id, self.db, self.first)
        self.assertIsNone(result["invitation_id"])

    def test_stale_session_cannot_accept_cancelled_invitation(self):
        other = sessionmaker(bind=self.engine)()
        try:
            stale_invitation = other.get(GameInvitation, self.root.id)
            recipient = other.get(User, self.first.id)
            game_invitations.cancel_game_invitation(self.root.id, self.db, self.host)
            self.assertEqual(stale_invitation.status, GameInvitationStatus.PENDING)
            with self.assertRaises(HTTPException) as error:
                game_invitations.accept_game_invitation(stale_invitation.id, other, recipient)
            self.assertEqual(error.exception.status_code, 400)
        finally:
            other.close()


if __name__ == "__main__":
    unittest.main()
