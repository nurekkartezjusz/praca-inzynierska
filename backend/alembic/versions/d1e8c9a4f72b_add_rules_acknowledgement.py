from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "d1e8c9a4f72b"
down_revision: Union[str, None] = "f2c4a8d19b60"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "users",
        sa.Column(
            "rules_acknowledged",
            sa.Boolean(),
            server_default=sa.false(),
            nullable=False,
        ),
    )


def downgrade() -> None:
    op.drop_column("users", "rules_acknowledged")
