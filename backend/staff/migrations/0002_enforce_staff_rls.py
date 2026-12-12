from django.apps import apps
from django.db import migrations


def enforce_staff_rls(apps_registry, schema_editor):
    if schema_editor.connection.vendor != 'postgresql':
        return
    connection = schema_editor.connection
    for model_name in ('StaffMember', 'StaffAssignment'):
        model = apps_registry.get_model('staff', model_name)
        table = connection.ops.quote_name(model._meta.db_table)
        policy = connection.ops.quote_name(f'{model._meta.db_table}_tenant_isolation')
        with connection.cursor() as cursor:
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


def noop(apps_registry, schema_editor):
    pass


class Migration(migrations.Migration):
    dependencies = [
        ('staff', '0001_initial_staff'),
    ]

    operations = [
        migrations.RunPython(enforce_staff_rls, noop),
    ]
