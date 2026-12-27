from alembic import op
import sqlalchemy as sa


revision = 'f2b7d9e1c460'
down_revision = 'e4a9c2f7b318'
branch_labels = None
depends_on = None


def upgrade():
    with op.batch_alter_table('form_links', schema=None) as batch_op:
        batch_op.add_column(sa.Column('single_use', sa.Boolean(), nullable=False, server_default=sa.true()))
        batch_op.add_column(sa.Column('used_at', sa.DateTime(timezone=True), nullable=True))
        batch_op.add_column(sa.Column('label', sa.String(length=120), nullable=False, server_default=''))
    op.execute("update form_links set single_use = false")


def downgrade():
    with op.batch_alter_table('form_links', schema=None) as batch_op:
        batch_op.drop_column('label')
        batch_op.drop_column('used_at')
        batch_op.drop_column('single_use')
