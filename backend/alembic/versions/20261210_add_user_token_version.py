"""add token_version to users for server-side session revocation

Revision ID: 20261210_add_user_token_version
Revises: 20261209_add_blog_reading_time_override
Create Date: 2026-12-10

"""
from alembic import op
import sqlalchemy as sa

revision = "20261210_add_user_token_version"
down_revision = "20261209_add_blog_reading_time_override"
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)

    if not inspector.has_table("users"):
        return

    existing_columns = {column["name"] for column in inspector.get_columns("users")}

    if "token_version" not in existing_columns:
        op.add_column(
            "users",
            sa.Column("token_version", sa.Integer(), nullable=False, server_default="0"),
        )


def downgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)

    if not inspector.has_table("users"):
        return

    existing_columns = {column["name"] for column in inspector.get_columns("users")}

    if "token_version" in existing_columns:
        op.drop_column("users", "token_version")
