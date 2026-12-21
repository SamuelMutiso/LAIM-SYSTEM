from alembic import op
import sqlalchemy as sa


revision = 'd1f6b3c8a925'
down_revision = 'c7d2a4e9f150'
branch_labels = None
depends_on = None


def upgrade():
    with op.batch_alter_table('church_events', schema=None) as batch_op:
        batch_op.add_column(sa.Column('kind', sa.String(length=20), nullable=False, server_default='event'))
        batch_op.add_column(sa.Column('target', sa.Numeric(precision=12, scale=2), nullable=True))
    for table in ('pledges', 'fund_contributions'):
        with op.batch_alter_table(table, schema=None) as batch_op:
            batch_op.add_column(sa.Column('event_id', sa.Integer(), nullable=True))
            batch_op.create_index(batch_op.f(f'ix_{table}_event_id'), ['event_id'], unique=False)
            batch_op.create_foreign_key(f'fk_{table}_event_id', 'church_events', ['event_id'], ['id'])


def downgrade():
    for table in ('pledges', 'fund_contributions'):
        with op.batch_alter_table(table, schema=None) as batch_op:
            batch_op.drop_constraint(f'fk_{table}_event_id', type_='foreignkey')
            batch_op.drop_index(batch_op.f(f'ix_{table}_event_id'))
            batch_op.drop_column('event_id')
    with op.batch_alter_table('church_events', schema=None) as batch_op:
        batch_op.drop_column('target')
        batch_op.drop_column('kind')
