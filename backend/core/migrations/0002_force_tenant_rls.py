from django.apps import apps
from django.db import migrations


def enforce_tenant_rls(apps_registry, schema_editor):
    if schema_editor.connection.vendor != 'postgresql':
        return

    connection = schema_editor.connection
    existing = set(connection.introspection.table_names())
    with connection.cursor() as cursor:
        user_model = apps_registry.get_model('accounts', 'User')
        user_table = connection.ops.quote_name(user_model._meta.db_table)
        user_policy = connection.ops.quote_name(f'{user_model._meta.db_table}_tenant_isolation')
        cursor.execute(f'DROP POLICY IF EXISTS {user_policy} ON {user_table}')
        cursor.execute(f'ALTER TABLE {user_table} DISABLE ROW LEVEL SECURITY')

        for model in apps_registry.get_models():
            if model._meta.label == 'accounts.User':
                continue
            if 'school' not in {field.name for field in model._meta.fields}:
                continue
            if model._meta.db_table not in existing:
                continue

            table = connection.ops.quote_name(model._meta.db_table)
            policy = connection.ops.quote_name(f'{model._meta.db_table}_tenant_isolation')
            cursor.execute(f'ALTER TABLE {table} ENABLE ROW LEVEL SECURITY')
            cursor.execute(f'ALTER TABLE {table} FORCE ROW LEVEL SECURITY')
            cursor.execute(f'DROP POLICY IF EXISTS {policy} ON {table}')
            cursor.execute(
                f"""
                CREATE POLICY {policy}
                ON {table}
                USING (school_id::text = NULLIF(current_setting('app.current_school_id', true), ''))
                WITH CHECK (school_id::text = NULLIF(current_setting('app.current_school_id', true), ''))
                """
            )


def relax_tenant_rls(apps_registry, schema_editor):
    if schema_editor.connection.vendor != 'postgresql':
        return

    connection = schema_editor.connection
    with connection.cursor() as cursor:
        for model in apps_registry.get_models():
            if model._meta.label == 'accounts.User':
                continue
            if 'school' not in {field.name for field in model._meta.fields}:
                continue
            table = connection.ops.quote_name(model._meta.db_table)
            cursor.execute(f'ALTER TABLE {table} NO FORCE ROW LEVEL SECURITY')
        user_model = apps_registry.get_model('accounts', 'User')
        user_table = connection.ops.quote_name(user_model._meta.db_table)
        user_policy = connection.ops.quote_name(f'{user_model._meta.db_table}_tenant_isolation')
        cursor.execute(f'ALTER TABLE {user_table} ENABLE ROW LEVEL SECURITY')
        cursor.execute(f'DROP POLICY IF EXISTS {user_policy} ON {user_table}')
        cursor.execute(
            f"""
            CREATE POLICY {user_policy}
            ON {user_table}
            USING (school_id::text = NULLIF(current_setting('app.current_school_id', true), ''))
            WITH CHECK (school_id::text = NULLIF(current_setting('app.current_school_id', true), ''))
            """
        )


class Migration(migrations.Migration):
    dependencies = [
        ('core', '0001_enable_tenant_rls'),
        ('accounts', '0003_loginattempt_auditlog_backuprecord'),
        ('academics', '0002_enrollmentmovement'),
        ('finance', '0003_alter_receipt_options'),
        ('students', '0002_alter_student_options'),
    ]

    operations = [
        migrations.RunPython(enforce_tenant_rls, relax_tenant_rls),
    ]
