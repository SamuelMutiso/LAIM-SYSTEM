from alembic import op
import sqlalchemy as sa


revision = 'c7d2a4e9f150'
down_revision = 'b3e8f1a26c47'
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        'church_events',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('branch_id', sa.Integer(), nullable=False),
        sa.Column('all_branches', sa.Boolean(), nullable=False),
        sa.Column('title', sa.String(length=160), nullable=False),
        sa.Column('starts_on', sa.Date(), nullable=False),
        sa.Column('ends_on', sa.Date(), nullable=False),
        sa.Column('time', sa.String(length=80), nullable=False),
        sa.Column('venue', sa.String(length=160), nullable=False),
        sa.Column('details', sa.Text(), nullable=False),
        sa.Column('created_by_id', sa.Integer(), nullable=True),
        sa.Column('created_by_name', sa.String(length=160), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(['branch_id'], ['branches.id']),
        sa.ForeignKeyConstraint(['created_by_id'], ['users.id']),
        sa.PrimaryKeyConstraint('id'),
    )
    with op.batch_alter_table('church_events', schema=None) as batch_op:
        batch_op.create_index(batch_op.f('ix_church_events_branch_id'), ['branch_id'], unique=False)
        batch_op.create_index(batch_op.f('ix_church_events_starts_on'), ['starts_on'], unique=False)
        batch_op.create_index(batch_op.f('ix_church_events_ends_on'), ['ends_on'], unique=False)


def downgrade():
    op.drop_table('church_events')
