from django.apps import apps
from django.db import connection, migrations


def enable_rls(apps_registry, schema_editor):
    if schema_editor.connection.vendor != 'postgresql':
        return
    existing = set(schema_editor.connection.introspection.table_names())
    for model in apps_registry.get_models():
        field_names = {field.name for field in model._meta.fields}
        if 'school' not in field_names:
            continue
        table = model._meta.db_table
        if table not in existing:
            continue
        quoted_table = connection.ops.quote_name(table)
        policy_name = f'{table}_tenant_isolation'
        with connection.cursor() as cursor:
            cursor.execute(f'ALTER TABLE {quoted_table} ENABLE ROW LEVEL SECURITY')
            cursor.execute(f'DROP POLICY IF EXISTS {connection.ops.quote_name(policy_name)} ON {quoted_table}')
            cursor.execute(
                f"""
                CREATE POLICY {connection.ops.quote_name(policy_name)}
                ON {quoted_table}
                USING (school_id::text = current_setting('app.current_school_id', true))
                WITH CHECK (school_id::text = current_setting('app.current_school_id', true))
                """
            )


def disable_rls(apps_registry, schema_editor):
    if schema_editor.connection.vendor != 'postgresql':
        return
    for model in apps_registry.get_models():
        if 'school' not in {field.name for field in model._meta.fields}:
            continue
        table = model._meta.db_table
        quoted_table = connection.ops.quote_name(table)
        policy_name = f'{table}_tenant_isolation'
        with connection.cursor() as cursor:
            cursor.execute(f'DROP POLICY IF EXISTS {connection.ops.quote_name(policy_name)} ON {quoted_table}')
            cursor.execute(f'ALTER TABLE {quoted_table} DISABLE ROW LEVEL SECURITY')


class Migration(migrations.Migration):
    dependencies = [
        ('accounts', '0002_phoneotp'),
        ('schools', '0001_initial'),
        ('students', '0001_initial'),
        ('academics', '0001_initial'),
        ('finance', '0002_discount_paymentcorrection_prioryearbalance_and_more'),
        ('communications', '0001_initial'),
    ]

    operations = [
        migrations.RunPython(enable_rls, disable_rls),
    ]
