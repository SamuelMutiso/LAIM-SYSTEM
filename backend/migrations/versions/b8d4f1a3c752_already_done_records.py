"""Mark records of things already done

Revision ID: b8d4f1a3c752
Revises: a5c3e8f2d917
Create Date: 2026-12-27 16:30:00

"""
from alembic import op
import sqlalchemy as sa


revision = 'b8d4f1a3c752'
down_revision = 'a5c3e8f2d917'
branch_labels = None
depends_on = None


def upgrade():
    with op.batch_alter_table('ceremonies', schema=None) as batch_op:
        batch_op.add_column(sa.Column('already_done', sa.Boolean(), nullable=False, server_default=sa.false()))
    op.execute("UPDATE ceremonies SET already_done = true WHERE link_id IN (SELECT id FROM form_links WHERE already_done)")


def downgrade():
    with op.batch_alter_table('ceremonies', schema=None) as batch_op:
        batch_op.drop_column('already_done')
