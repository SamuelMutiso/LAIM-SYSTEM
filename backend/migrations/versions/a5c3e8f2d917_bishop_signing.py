from alembic import op
import sqlalchemy as sa


revision = 'a5c3e8f2d917'
down_revision = 'f2b7d9e1c460'
branch_labels = None
depends_on = None


def upgrade():
    with op.batch_alter_table('users', schema=None) as batch_op:
        batch_op.add_column(sa.Column('signature', sa.Text(), nullable=True))
    with op.batch_alter_table('form_links', schema=None) as batch_op:
        batch_op.add_column(sa.Column('already_done', sa.Boolean(), nullable=False, server_default=sa.false()))
    with op.batch_alter_table('ceremonies', schema=None) as batch_op:
        batch_op.add_column(sa.Column('signed_by_id', sa.Integer(), nullable=True))
        batch_op.add_column(sa.Column('signed_by_name', sa.String(length=160), nullable=False, server_default=''))
        batch_op.add_column(sa.Column('signed_at', sa.DateTime(timezone=True), nullable=True))
        batch_op.add_column(sa.Column('sign_code', sa.String(length=20), nullable=True))
        batch_op.create_index(batch_op.f('ix_ceremonies_sign_code'), ['sign_code'], unique=True)
        batch_op.create_foreign_key('fk_ceremonies_signed_by_id', 'users', ['signed_by_id'], ['id'])


def downgrade():
    with op.batch_alter_table('ceremonies', schema=None) as batch_op:
        batch_op.drop_constraint('fk_ceremonies_signed_by_id', type_='foreignkey')
        batch_op.drop_index(batch_op.f('ix_ceremonies_sign_code'))
        batch_op.drop_column('sign_code')
        batch_op.drop_column('signed_at')
        batch_op.drop_column('signed_by_name')
        batch_op.drop_column('signed_by_id')
    with op.batch_alter_table('form_links', schema=None) as batch_op:
        batch_op.drop_column('already_done')
    with op.batch_alter_table('users', schema=None) as batch_op:
        batch_op.drop_column('signature')
