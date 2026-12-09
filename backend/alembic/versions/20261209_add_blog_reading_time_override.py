"""add blog reading time override flag

Revision ID: 20261209_add_blog_reading_time_override
Revises: 20260409_add_certificate_type_fields
Create Date: 2026-12-09

"""
from alembic import op
import sqlalchemy as sa

revision = "20261209_add_blog_reading_time_override"
down_revision = "20260409_add_certificate_type_fields"
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)

    if not inspector.has_table("blog_posts"):
        return

    existing_columns = {column["name"] for column in inspector.get_columns("blog_posts")}

    if "reading_time_overridden" not in existing_columns:
        op.add_column(
            "blog_posts",
            sa.Column(
                "reading_time_overridden",
                sa.Boolean(),
                nullable=False,
                server_default=sa.text("false"),
            ),
        )


def downgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)

    if not inspector.has_table("blog_posts"):
        return

    existing_columns = {column["name"] for column in inspector.get_columns("blog_posts")}

    if "reading_time_overridden" in existing_columns:
        op.drop_column("blog_posts", "reading_time_overridden")
