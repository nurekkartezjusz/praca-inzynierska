from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "f2c4a8d19b60"
down_revision: Union[str, None] = "c61e4a8f2d90"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "game_chat_messages",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("room_id", sa.Integer(), nullable=False),
        sa.Column("sender_id", sa.Integer(), nullable=False),
        sa.Column("content", sa.String(length=500), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(
            ["room_id"],
            ["game_invitations.id"],
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["sender_id"],
            ["users.id"],
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_game_chat_messages_id",
        "game_chat_messages",
        ["id"],
    )
    op.create_index(
        "ix_game_chat_messages_room_id",
        "game_chat_messages",
        ["room_id"],
    )


def downgrade() -> None:
    op.drop_index("ix_game_chat_messages_room_id", table_name="game_chat_messages")
    op.drop_index("ix_game_chat_messages_id", table_name="game_chat_messages")
    op.drop_table("game_chat_messages")