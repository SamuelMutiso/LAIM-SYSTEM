from alembic import op
import sqlalchemy as sa


revision = 'b3e8f1a26c47'
down_revision = 'a9c1e5d70b34'
branch_labels = None
depends_on = None


def upgrade():
    with op.batch_alter_table('users', schema=None) as batch_op:
        batch_op.drop_constraint('ck_user_role', type_='check')
        batch_op.create_check_constraint('ck_user_role', "role in ('bishop','pastor','secretary','cell_leader','dept_leader','admin','instruments')")
    with op.batch_alter_table('inventory_items', schema=None) as batch_op:
        batch_op.add_column(sa.Column('use', sa.String(length=20), nullable=False, server_default='Church'))
        batch_op.add_column(sa.Column('missing', sa.String(length=200), nullable=False, server_default=''))
    op.execute("update inventory_items set category = 'Amplifiers & Combos' where category = 'Amplifiers'")


def downgrade():
    op.execute("update inventory_items set category = 'Amplifiers' where category = 'Amplifiers & Combos'")
    op.execute("delete from users where role = 'instruments'")
    with op.batch_alter_table('inventory_items', schema=None) as batch_op:
        batch_op.drop_column('missing')
        batch_op.drop_column('use')
    with op.batch_alter_table('users', schema=None) as batch_op:
        batch_op.drop_constraint('ck_user_role', type_='check')
        batch_op.create_check_constraint('ck_user_role', "role in ('bishop','pastor','secretary','cell_leader','dept_leader','admin')")
