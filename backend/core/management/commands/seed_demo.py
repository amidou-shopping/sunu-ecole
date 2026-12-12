from django.conf import settings
from django.core.management.base import BaseCommand
from django.core.management.base import CommandError

from accounts.models import User
from schools.models import School, SchoolYear
from students.models import Student, Guardian, StudentGuardian
from academics.models import Level, ClassGroup, Subject, GradingPeriod, Enrollment
from core.tenancy import set_current_school
import secrets


class Command(BaseCommand):
    help = "Creates an isolated SamaÉcole pilot demonstration environment"

    def add_arguments(self, parser):
        parser.add_argument(
            '--password',
            help='Set or reset the temporary demo director password.',
        )

    def handle(self, *args, **options):
        if not settings.DEBUG:
            raise CommandError('seed_demo est désactivé lorsque DEBUG=False.')
        school, _ = School.objects.get_or_create(
            code='PILOTE-DK',
            defaults={
                'name': 'École Pilote de Dakar',
                'school_type': 'privé',
                'region': 'Dakar',
                'department': 'Dakar',
                'commune': 'Yoff',
                'phone': '+221 77 000 00 00',
                'email': 'pilote@samaecole.sn',
            },
        )
        set_current_school(school.id)
        director, created = User.objects.get_or_create(
            username='directeur-pilote',
            defaults={
                'school': school,
                'role': 'director',
                'phone': '+221770000001',
                'phone_verified': True,
            },
        )
        password = options.get('password') or secrets.token_urlsafe(18)
        if created or options.get('password'):
            director.set_password(password)
            director.save()

        year, _ = SchoolYear.objects.get_or_create(
            school=school,
            name='2026-2027',
            defaults={
                'start_date': '2026-10-01',
                'end_date': '2027-07-31',
                'is_active': True,
            },
        )
        level, _ = Level.objects.get_or_create(
            school=school,
            code='CM2',
            defaults={'name': 'CM2'},
        )
        class_group, _ = ClassGroup.objects.get_or_create(
            school=school,
            school_year=year,
            level=level,
            name='CM2 A',
            defaults={'capacity': 40},
        )
        for code, name, coef in [('MATH', 'Mathématiques', 3), ('FR', 'Français', 3), ('HG', 'Histoire-Géographie', 2)]:
            Subject.objects.get_or_create(
                school=school,
                code=code,
                defaults={'name': name, 'coefficient': coef},
            )
        for i, name in enumerate(['Trimestre 1', 'Trimestre 2', 'Trimestre 3'], start=1):
            GradingPeriod.objects.get_or_create(school=school, school_year=year, name=name, defaults={'order': i})

        # Demo parent account (phone+OTP)
        parent_user, _ = User.objects.get_or_create(
            phone='+221770000099',
            defaults={
                'username': 'parent-pilote',
                'school': school,
                'role': 'parent',
                'phone_verified': True,
                'first_name': 'Parent',
                'last_name': 'Pilote',
            },
        )
        if not parent_user.school_id:
            parent_user.school = school
            parent_user.role = 'parent'
            parent_user.phone_verified = True
            parent_user.save()

        guardian, _ = Guardian.objects.get_or_create(
            school=school,
            phone='+221770000099',
            defaults={'first_name': 'Parent', 'last_name': 'Pilote', 'address': 'Dakar'},
        )

        demo_students = [
            ('SE-2026-001', 'Awa', 'Diop'),
            ('SE-2026-002', 'Mamadou', 'Fall'),
            ('SE-2026-003', 'Fatou', 'Ndiaye'),
        ]
        for registration, first_name, last_name in demo_students:
            student, _ = Student.objects.get_or_create(
                school=school,
                registration_number=registration,
                defaults={'first_name': first_name, 'last_name': last_name},
            )
            StudentGuardian.objects.get_or_create(
                school=school,
                student=student,
                guardian=guardian,
                defaults={'relationship': 'tuteur', 'is_primary': True},
            )
            Enrollment.objects.get_or_create(
                school=school,
                student=student,
                school_year=year,
                defaults={'class_group': class_group, 'status': 'active'},
            )

        if created or options.get('password'):
            self.stdout.write(self.style.SUCCESS(
                f"École pilote prête. Directeur: directeur-pilote | Mot de passe temporaire: {password} | Parent OTP: +221770000099"
            ))
        else:
            self.stdout.write(self.style.SUCCESS(
                "École pilote prête. Le compte directeur existant a été conservé. Parent OTP: +221770000099"
            ))
