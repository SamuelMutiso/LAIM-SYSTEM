from alembic import op
import sqlalchemy as sa


revision = 'e4a9c2f7b318'
down_revision = 'd1f6b3c8a925'
branch_labels = None
depends_on = None


def upgrade():
    with op.batch_alter_table('church_events', schema=None) as batch_op:
        batch_op.add_column(sa.Column('date_tbc', sa.Boolean(), nullable=False, server_default=sa.false()))
        batch_op.add_column(sa.Column('led_by', sa.String(length=160), nullable=False, server_default=''))
        batch_op.add_column(sa.Column('speakers', sa.Text(), nullable=False, server_default=''))
    op.create_table(
        'form_links',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('token', sa.String(length=40), nullable=False),
        sa.Column('branch_id', sa.Integer(), nullable=False),
        sa.Column('kind', sa.String(length=20), nullable=False),
        sa.Column('expires_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('active', sa.Boolean(), nullable=False),
        sa.Column('submissions', sa.Integer(), nullable=False),
        sa.Column('created_by_name', sa.String(length=160), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(['branch_id'], ['branches.id']),
        sa.PrimaryKeyConstraint('id'),
    )
    with op.batch_alter_table('form_links', schema=None) as batch_op:
        batch_op.create_index(batch_op.f('ix_form_links_token'), ['token'], unique=True)
        batch_op.create_index(batch_op.f('ix_form_links_branch_id'), ['branch_id'], unique=False)
    op.create_table(
        'ceremonies',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('branch_id', sa.Integer(), nullable=False),
        sa.Column('kind', sa.String(length=20), nullable=False),
        sa.Column('source', sa.String(length=10), nullable=False),
        sa.Column('reviewed', sa.Boolean(), nullable=False),
        sa.Column('link_id', sa.Integer(), nullable=True),
        sa.Column('name', sa.String(length=160), nullable=False),
        sa.Column('birth_date', sa.Date(), nullable=True),
        sa.Column('gender', sa.String(length=1), nullable=False),
        sa.Column('phone', sa.String(length=20), nullable=False),
        sa.Column('home_church', sa.String(length=120), nullable=False),
        sa.Column('details', sa.JSON(), nullable=False),
        sa.Column('ceremony_date', sa.Date(), nullable=True),
        sa.Column('place', sa.String(length=160), nullable=False),
        sa.Column('minister', sa.String(length=160), nullable=False),
        sa.Column('approved_by', sa.String(length=160), nullable=False),
        sa.Column('certificate_no', sa.String(length=40), nullable=False),
        sa.Column('notes', sa.Text(), nullable=False),
        sa.Column('created_by_name', sa.String(length=160), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(['branch_id'], ['branches.id']),
        sa.ForeignKeyConstraint(['link_id'], ['form_links.id']),
        sa.PrimaryKeyConstraint('id'),
    )
    with op.batch_alter_table('ceremonies', schema=None) as batch_op:
        batch_op.create_index(batch_op.f('ix_ceremonies_branch_id'), ['branch_id'], unique=False)
        batch_op.create_index(batch_op.f('ix_ceremonies_kind'), ['kind'], unique=False)
        batch_op.create_index(batch_op.f('ix_ceremonies_ceremony_date'), ['ceremony_date'], unique=False)


def downgrade():
    op.drop_table('ceremonies')
    op.drop_table('form_links')
    with op.batch_alter_table('church_events', schema=None) as batch_op:
        batch_op.drop_column('speakers')
        batch_op.drop_column('led_by')
        batch_op.drop_column('date_tbc')
