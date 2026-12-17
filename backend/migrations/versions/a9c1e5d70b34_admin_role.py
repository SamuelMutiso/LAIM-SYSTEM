from alembic import op


revision = 'a9c1e5d70b34'
down_revision = 'f2d8a4c6b913'
branch_labels = None
depends_on = None


def upgrade():
    with op.batch_alter_table('users', schema=None) as batch_op:
        batch_op.drop_constraint('ck_user_role', type_='check')
        batch_op.create_check_constraint('ck_user_role', "role in ('bishop','pastor','secretary','cell_leader','dept_leader','admin')")


def downgrade():
    op.execute("delete from users where role = 'admin'")
    with op.batch_alter_table('users', schema=None) as batch_op:
        batch_op.drop_constraint('ck_user_role', type_='check')
        batch_op.create_check_constraint('ck_user_role', "role in ('bishop','pastor','secretary','cell_leader','dept_leader')")
