from django.db import connection


def set_current_school(school_id):
    if connection.vendor != 'postgresql':
        return
    with connection.cursor() as cursor:
        cursor.execute(
            "SELECT set_config('app.current_school_id', %s, false)",
            [str(school_id) if school_id is not None else ''],
        )
