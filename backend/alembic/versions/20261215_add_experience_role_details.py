"""add employment_type, workplace_type, skills, link_url to experience

Revision ID: 20261215_add_experience_role_details
Revises: 20261210_add_user_token_version
Create Date: 2026-12-15

"""
from alembic import op
import sqlalchemy as sa

revision = "20261215_add_experience_role_details"
down_revision = "20261210_add_user_token_version"
branch_labels = None
depends_on = None

NEW_COLUMNS = (
    ("employment_type", sa.String(40)),
    ("workplace_type", sa.String(20)),
    ("skills", sa.Text()),
    ("link_url", sa.String()),
)


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)

    if not inspector.has_table("experience"):
        return

    existing_columns = {column["name"] for column in inspector.get_columns("experience")}

    for name, column_type in NEW_COLUMNS:
        if name not in existing_columns:
            op.add_column("experience", sa.Column(name, column_type, nullable=True))


def downgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)

    if not inspector.has_table("experience"):
        return

    existing_columns = {column["name"] for column in inspector.get_columns("experience")}

    for name, _ in reversed(NEW_COLUMNS):
        if name in existing_columns:
            op.drop_column("experience", name)
