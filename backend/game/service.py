"""Trwałość gry: odczyt i zapis GameSession oraz wiadomości dla klientów."""

import logging
from datetime import datetime, timedelta, timezone
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from game import engine, fields, rules
from game.common import FINISHED, IllegalAction
from models import GameSession

logger = logging.getLogger(__name__)

AFK_TIMEOUT_SECONDS = 180
_afk_skipped_rooms: set[int] = set()


def new_turn_deadline():
    return (
        datetime.now(timezone.utc) + timedelta(seconds=AFK_TIMEOUT_SECONDS)
    ).isoformat()

def get_session(db: Session, room_id: int, for_update: bool = False) -> GameSession | None:
    # populate_existing: sesja DB żyje tak długo jak połączenie WebSocket i inaczej zwracałaby nieaktualne dane.
    query = db.query(GameSession).filter(GameSession.invitation_id == room_id).populate_existing()
    if for_update:
        query = query.with_for_update()
    return query.first()


def state_message(session: GameSession, events: list[dict] | None = None) -> dict:
    try:
        resume = fields.public_resume(session.phase, session.resume_data)
    except (KeyError, TypeError, IndexError):
        logger.warning("Nie można odczytać danych wznowienia gry %s", session.invitation_id)
        resume = {}
    return {
        "type": "game_state",
        "state": session.state,
        "phase": session.phase,
        "resume": resume,
        "version": session.version,
        "events": events or [],
    }


def start_game(db: Session, room_id: int, players: list[dict]) -> GameSession:
    result = engine.new_game(players)
    result.state["turn_deadline"] = new_turn_deadline()
    session = GameSession(
        invitation_id=room_id,
        state=result.state,
        phase=result.phase,
        resume_data=result.resume,
        status="active",
        version=1,
    )
    db.add(session)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        return get_session(db, room_id)
    db.refresh(session)
    return session


def summarize_results(states: list[dict], user_id: int) -> dict:
    """Liczy statystyki użytkownika ze stanów zakończonych gier.

    Zwycięzcę wskazuje `winner_id` lub `degree` w starszych zapisach.
    Najczęściej wybierana klasa to ta z największą liczbą gier; remisy rozstrzyga
    kolejność alfabetyczna.
    """
    played = won = engineer = bachelor = 0
    class_counts: dict[str, int] = {}
    for state in states:
        player = next((p for p in state.get("players", []) if p.get("user_id") == user_id), None)
        if player is None:
            continue
        played += 1
        degree = player.get("degree")
        klass = player.get("klass")
        winner_id = state.get("winner_id")
        is_winner = player.get("id") == winner_id if winner_id is not None else bool(degree)
        if is_winner:
            won += 1
            if degree == "INŻYNIER":
                engineer += 1
            elif degree == "LICENCJAT":
                bachelor += 1
        if klass:
            class_counts[klass] = class_counts.get(klass, 0) + 1

    favorite = max(sorted(class_counts), key=class_counts.get, default=None)
    return {
        "games_played": played,
        "games_won": won,
        "games_lost": played - won,
        "win_rate": round(won * 100 / played) if played else 0,
        "engineer_titles": engineer,
        "bachelor_titles": bachelor,
        "favorite_class": favorite,
    }


def get_user_stats(db: Session, user_id: int) -> dict:
    finished = (
        db.query(GameSession.state)
        .filter(
            GameSession.status == "finished",
            GameSession.state["players"].contains([{"user_id": user_id}]),
        )
        .all()
    )
    return summarize_results([row[0] for row in finished], user_id)


def apply_action(db: Session, room_id: int, user_id: int, action: dict) -> tuple[GameSession, list[dict]]:
    session = get_session(db, room_id, for_update=True)
    try:
        if session is None:
            raise IllegalAction("Gra nie została rozpoczęta")

        player_id = next(
            (player["id"] for player in session.state["players"] if player["user_id"] == user_id),
            None,
        )
        if player_id is None:
            raise IllegalAction("Nie uczestniczysz w tej grze")

        if turn_deadline_has_passed(session.state):
            raise IllegalAction("Czas na wykonanie ruchu minął")

        previous_state = session.state
        try:
            result = engine.apply(
                session.state, session.phase, action, player_id, resume=session.resume_data
            )
        except (KeyError, TypeError, IndexError):
            logger.exception("Zapis gry %s jest niezgodny z silnikiem", room_id)
            raise IllegalAction("Zapis gry jest niezgodny z obecną wersją gry")

        action_type = action.get("type")
        player = previous_state["players"][player_id]

        manual_roll = action_type == "roll" and player["skipTurnsLeft"] == 0
        manual_decision = action_type in {
            "answer",
            "use_hint",
            "use_wisdom",
            "claim_bonus",
            "library_exchange",
            "dziekanat",
        }
        turn_changed = result.state["turnNumber"] != previous_state["turnNumber"]

        if result.phase == FINISHED:
            result.state.pop("turn_deadline", None)
        elif turn_changed or manual_roll or manual_decision or "turn_deadline" not in result.state:
            result.state["turn_deadline"] = new_turn_deadline()

        session.state = result.state
        session.phase = result.phase
        session.resume_data = result.resume
        session.status = "finished" if result.phase == FINISHED else "active"
        session.version += 1
        db.commit()
    except BaseException:
        db.rollback()
        raise

    db.refresh(session)
    return session, result.events

def turn_deadline_has_passed(state: dict) -> bool:
    value = state.get("turn_deadline")
    if value is None:
        return False

    deadline = datetime.fromisoformat(value)
    if deadline.utcoffset() is None:
        raise ValueError("Termin tury nie ma strefy czasowej")

    return datetime.now(timezone.utc) >= deadline


def _has_current_afk_state(state: dict) -> bool:
    if not isinstance(state, dict) or type(state.get("turnNumber")) is not int:
        return False
    players = state.get("players")
    turn = state.get("turn")
    return (
        isinstance(players, list)
        and rules.MIN_PLAYERS <= len(players) <= rules.MAX_PLAYERS
        and type(turn) is int
        and 0 <= turn < len(players)
        and all(
            isinstance(player, dict)
            and type(player.get("id")) is int
            and player["id"] == index
            and type(player.get("user_id")) is int
            and type(player.get("practicesCompleted")) is int
            and type(player.get("afk")) is bool
            for index, player in enumerate(players)
        )
    )


def expire_turn_if_due(db: Session, room_id: int) -> tuple[GameSession, list[dict]] | None:
    try:
        session = get_session(db, room_id, for_update=True)

        if session is None or session.status != "active":
            db.rollback()
            return None

        if not _has_current_afk_state(session.state) or session.state.get("turn_deadline") is None:
            if room_id not in _afk_skipped_rooms:
                logger.warning("Pominięto monitor AFK gry %s: starszy zapis lub brak terminu", room_id)
                _afk_skipped_rooms.add(room_id)
            db.rollback()
            return None

        _afk_skipped_rooms.discard(room_id)
        if not turn_deadline_has_passed(session.state):
            db.rollback()
            return None

        result = engine.expire_turn(session.state)

        if result.phase == FINISHED:
            result.state.pop("turn_deadline", None)
        else:
            result.state["turn_deadline"] = new_turn_deadline()

        session.state = result.state
        session.phase = result.phase
        session.resume_data = result.resume
        session.status = "finished" if result.phase == FINISHED else "active"
        session.version += 1

        db.commit()
        db.refresh(session)
        return session, result.events
    except BaseException:
        db.rollback()
        raise

def restore_player_from_afk(
    db: Session, room_id: int, user_id: int
) -> tuple[GameSession, list[dict]] | None:
    try:
        session = get_session(db, room_id, for_update=True)

        if session is None or session.status != "active" or session.state.get("gameOver"):
            raise IllegalAction("Gra nie jest aktywna")

        players = [dict(player) for player in session.state["players"]]
        player = next((p for p in players if p["user_id"] == user_id), None)

        if player is None:
            raise IllegalAction("Nie uczestniczysz w tej grze")

        if turn_deadline_has_passed(session.state):
            raise IllegalAction("Oczekiwanie na rozliczenie poprzedniej tury")

        if not player.get("afk", False):
            db.rollback()
            return None

        player["afk"] = False
        state = dict(session.state)
        state["players"] = players
        session.state = state
        session.version += 1

        db.commit()
        db.refresh(session)
        return session, [{"type": "player_returned", "player_id": player["id"]}]
    except BaseException:
        db.rollback()
        raise