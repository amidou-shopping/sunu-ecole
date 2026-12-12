from django.test import TestCase
from django.core.management import call_command
from django.db import connection
from django.test import override_settings
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import AccessToken

from accounts.models import User
from core.tenancy import set_current_school
from schools.models import School, SchoolYear
from students.models import Student
from academics.models import (
    Attendance, ClassGroup, Evaluation, Grade, GradingPeriod, Level,
    Subject, Enrollment, EnrollmentMovement,
)
from finance.models import Payment, PaymentCorrection


class PilotReadinessTests(TestCase):
    def test_health_endpoint_returns_database_status(self):
        response = self.client.get('/api/health/')
        self.assertEqual(response.status_code, 200)
        self.assertIn(response.json()['status'], ('ok', 'degraded'))

    @override_settings(DEBUG=True)
    def test_demo_seed_creates_school_director_and_students(self):
        call_command('seed_demo', password='TestDemoPass!')
        school = School.objects.get(code='PILOTE-DK')
        director = User.objects.get(username='directeur-pilote')
        self.assertEqual(director.school, school)
        self.assertEqual(director.role, 'director')
        self.assertTrue(director.check_password('TestDemoPass!'))
        self.assertEqual(Student.objects.filter(school=school).count(), 3)

    def test_login_jwt_contains_signed_tenant_claim(self):
        school = School.objects.create(
            name='Connexion École',
            code='LOGIN',
            school_type='privé',
            region='Dakar',
        )
        User.objects.create_user(
            username='login-test',
            password='TestPassword123!',
            school=school,
            role='director',
        )
        api_client = APIClient()
        response = api_client.post('/api/auth/login/', {
            'username': 'login-test',
            'password': 'TestPassword123!',
        })
        self.assertEqual(response.status_code, 200)
        token = AccessToken(response.data['access'])
        self.assertEqual(token['school_id'], school.id)
        api_client.credentials(HTTP_AUTHORIZATION=f'Bearer {response.data["access"]}')
        set_current_school(school.id)
        Student.objects.create(
            school=school,
            registration_number='LOGIN-001',
            first_name='Aminata',
            last_name='Sow',
        )
        protected_response = api_client.get('/api/students/')
        self.assertEqual(protected_response.status_code, 200)
        self.assertEqual(len(protected_response.data['results']), 1)


class TenantIsolationTests(TestCase):
    def setUp(self):
        self.school_a = School.objects.create(name='École A', code='SEA', school_type='privé', region='Dakar')
        self.school_b = School.objects.create(name='École B', code='SEB', school_type='privé', region='Thiès')
        self.user_a = User.objects.create_user(
            username='director-a',
            password='TestPassword123!',
            school=self.school_a,
            role='director',
        )
        set_current_school(self.school_a.id)
        self.student_a = Student.objects.create(
            school=self.school_a,
            registration_number='A-001',
            first_name='Awa',
            last_name='Diop',
        )
        set_current_school(self.school_b.id)
        self.student_b = Student.objects.create(
            school=self.school_b,
            registration_number='B-001',
            first_name='Mamadou',
            last_name='Fall',
        )
        set_current_school(self.school_a.id)
        self.client = APIClient()
        self.client.force_authenticate(self.user_a)

    def test_student_list_is_tenant_scoped(self):
        response = self.client.get('/api/students/')
        self.assertEqual(response.status_code, 200)
        ids = [item['id'] for item in response.data['results']]
        self.assertIn(str(self.student_a.id), ids)
        self.assertNotIn(str(self.student_b.id), ids)

    def test_student_detail_from_another_tenant_is_hidden(self):
        response = self.client.get(f'/api/students/{self.student_b.id}/')
        self.assertEqual(response.status_code, 404)

    def test_student_cannot_be_created_or_moved_to_another_tenant(self):
        create_response = self.client.post('/api/students/', {
            'registration_number': 'A-002',
            'first_name': 'Moussa',
            'last_name': 'Ba',
            'school': self.school_b.id,
        })
        self.assertEqual(create_response.status_code, 201)
        self.assertEqual(create_response.data['school'], self.school_a.id)

        update_response = self.client.patch(
            f'/api/students/{self.student_a.id}/',
            {'school': self.school_b.id},
        )
        self.assertEqual(update_response.status_code, 200)
        self.student_a.refresh_from_db()
        self.assertEqual(self.student_a.school_id, self.school_a.id)

    def test_postgresql_rls_filters_unscoped_queries(self):
        if connection.vendor != 'postgresql':
            self.skipTest('PostgreSQL RLS is validated only with PostgreSQL.')
        set_current_school(self.school_a.id)
        try:
            self.assertEqual(Student.objects.count(), 1)
            self.assertEqual(Student.objects.first().id, self.student_a.id)
        finally:
            set_current_school(None)

    def test_accountant_cannot_access_student_records(self):
        self.user_a.role = 'accountant'
        self.user_a.save(update_fields=['role'])
        response = self.client.get('/api/students/')
        self.assertEqual(response.status_code, 403)


class GradeAndPaymentTests(TestCase):
    def setUp(self):
        self.school = School.objects.create(name='École Test', code='TEST', school_type='privé', region='Dakar')
        self.user = User.objects.create_user(
            username='accountant',
            password='TestPassword123!',
            school=self.school,
            role='director',
        )
        set_current_school(self.school.id)
        self.student = Student.objects.create(
            school=self.school,
            registration_number='T-001',
            first_name='Fatou',
            last_name='Ndiaye',
        )
        self.year = SchoolYear.objects.create(
            school=self.school,
            name='2026-2027',
            start_date='2026-10-01',
            end_date='2027-07-31',
            is_active=True,
        )
        self.level = Level.objects.create(school=self.school, name='CM2', code='CM2')
        self.subject = Subject.objects.create(school=self.school, name='Mathématiques', code='MATH', coefficient=3)
        self.class_group = ClassGroup.objects.create(
            school=self.school,
            school_year=self.year,
            level=self.level,
            name='CM2 A',
        )
        self.period = GradingPeriod.objects.create(
            school=self.school,
            school_year=self.year,
            name='Premier trimestre',
        )
        self.evaluation = Evaluation.objects.create(
            school=self.school,
            class_group=self.class_group,
            subject=self.subject,
            period=self.period,
            title='Devoir',
            max_score=20,
            weight=1,
        )
        self.client = APIClient()
        self.client.force_authenticate(self.user)

    def test_grade_above_max_score_is_rejected(self):
        Enrollment.objects.create(
            school=self.school,
            student=self.student,
            class_group=self.class_group,
            school_year=self.year,
            status='active',
        )
        response = self.client.post('/api/grades/', {
            'evaluation': str(self.evaluation.id),
            'student': str(self.student.id),
            'score': '21',
            'status': 'present',
        })
        self.assertEqual(response.status_code, 400)

    def test_grade_requires_enrollment_and_valid_present_score(self):
        response = self.client.post('/api/grades/', {
            'evaluation': str(self.evaluation.id),
            'student': str(self.student.id),
            'score': '14',
            'status': 'present',
        })
        self.assertEqual(response.status_code, 400)

        Enrollment.objects.create(
            school=self.school,
            student=self.student,
            class_group=self.class_group,
            school_year=self.year,
            status='active',
        )
        response = self.client.post('/api/grades/', {
            'evaluation': str(self.evaluation.id),
            'student': str(self.student.id),
            'score': '14',
            'status': 'present',
        })
        self.assertEqual(response.status_code, 201)

    def test_grade_batch_rejects_absence_as_zero(self):
        Enrollment.objects.create(
            school=self.school,
            student=self.student,
            class_group=self.class_group,
            school_year=self.year,
            status='active',
        )
        response = self.client.post('/api/grades/bulk/', [{
            'evaluation': str(self.evaluation.id),
            'student': str(self.student.id),
            'score': '0',
            'status': 'absent',
        }], format='json')
        self.assertEqual(response.status_code, 400)

    def test_grade_batch_creates_and_updates_enrolled_student_grade(self):
        Enrollment.objects.create(
            school=self.school,
            student=self.student,
            class_group=self.class_group,
            school_year=self.year,
            status='active',
        )
        payload = [{
            'evaluation': str(self.evaluation.id),
            'student': str(self.student.id),
            'score': '12',
            'status': 'present',
        }]
        first_response = self.client.post('/api/grades/bulk/', payload, format='json')
        self.assertEqual(first_response.status_code, 201)
        payload[0]['score'] = '15'
        second_response = self.client.post('/api/grades/bulk/', payload, format='json')
        self.assertEqual(second_response.status_code, 201)
        self.assertEqual(Grade.objects.filter(student=self.student, evaluation=self.evaluation).count(), 1)
        self.assertEqual(
            Grade.objects.get(student=self.student, evaluation=self.evaluation).score,
            15,
        )

    def test_report_card_pdf_is_generated_from_saved_grades(self):
        Grade.objects.create(
            school=self.school,
            evaluation=self.evaluation,
            student=self.student,
            score=14,
            status='present',
        )
        response = self.client.get(
            f'/api/report-cards/student/{self.student.id}/pdf/'
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response['Content-Type'], 'application/pdf')
        self.assertTrue(response.content.startswith(b'%PDF'))

    def test_attendance_can_be_created_and_justified(self):
        response = self.client.post('/api/attendance/', {
            'student': str(self.student.id),
            'date': '2026-12-09',
            'reason': '',
            'is_justified': False,
        })
        self.assertEqual(response.status_code, 201)
        attendance_id = response.data['id']
        justify_response = self.client.post(
            f'/api/attendance/{attendance_id}/justify/',
            {'reason': 'Rendez-vous médical'},
        )
        self.assertEqual(justify_response.status_code, 200)
        self.assertTrue(justify_response.data['is_justified'])

    def test_attendance_can_be_searched_and_filtered(self):
        Attendance.objects.create(
            school=self.school,
            student=self.student,
            date='2026-12-09',
            reason='Retard',
            is_justified=False,
        )
        response = self.client.get('/api/attendance/?search=Fatou&is_justified=false')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['count'], 1)
        self.assertEqual(response.data['results'][0]['student_first_name'], 'Fatou')
        self.assertEqual(response.data['results'][0]['student_registration_number'], 'T-001')

    def test_school_year_rejects_invalid_dates_and_multiple_active_years(self):
        invalid_dates_response = self.client.post('/api/school-years/', {
            'name': '2027-2028',
            'start_date': '2027-09-01',
            'end_date': '2027-08-31',
            'is_active': False,
        })
        self.assertEqual(invalid_dates_response.status_code, 400)

        active_year_response = self.client.post('/api/school-years/', {
            'name': '2027-2028',
            'start_date': '2027-09-01',
            'end_date': '2028-07-31',
            'is_active': True,
        })
        self.assertEqual(active_year_response.status_code, 400)

    def test_classes_can_be_filtered_by_school_year(self):
        other_year = SchoolYear.objects.create(
            school=self.school,
            name='2027-2028',
            start_date='2027-10-01',
            end_date='2028-07-31',
        )
        other_class = ClassGroup.objects.create(
            school=self.school,
            school_year=other_year,
            level=self.level,
            name='CM2 B',
        )
        response = self.client.get(f'/api/classes/?school_year={other_year.id}')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['count'], 1)
        self.assertEqual(response.data['results'][0]['id'], str(other_class.id))

    def test_confirmed_payment_creates_receipt_and_can_be_cancelled_with_trace(self):
        response = self.client.post('/api/payments/', {
            'student': str(self.student.id),
            'amount': '25000',
            'payment_date': '2026-12-09',
            'payment_method': 'Espèces',
            'reference': 'CAISSE-001',
            'status': 'confirmed',
        })
        self.assertEqual(response.status_code, 201)
        payment_id = response.data['id']
        receipt_response = self.client.get('/api/receipts/')
        self.assertEqual(receipt_response.status_code, 200)
        receipt_id = receipt_response.data['results'][0]['id']
        pdf_response = self.client.get(f'/api/receipts/{receipt_id}/pdf/')
        self.assertEqual(pdf_response.status_code, 200)
        self.assertTrue(pdf_response.content.startswith(b'%PDF'))
        cancel_response = self.client.post(
            f'/api/payments/{payment_id}/cancel/',
            {'reason': 'Paiement saisi par erreur'},
        )
        self.assertEqual(cancel_response.status_code, 200)
        self.assertEqual(cancel_response.data['status'], 'cancelled')
        self.assertTrue(PaymentCorrection.objects.filter(payment_id=payment_id).exists())

    def test_payment_cannot_reference_student_from_another_school(self):
        other_school = School.objects.create(
            name='Autre École',
            code='OTHER',
            school_type='privé',
            region='Thiès',
        )
        set_current_school(other_school.id)
        other_student = Student.objects.create(
            school=other_school,
            registration_number='O-001',
            first_name='Moussa',
            last_name='Ba',
        )
        set_current_school(self.school.id)
        response = self.client.post('/api/payments/', {
            'student': str(other_student.id),
            'amount': '10000',
            'payment_date': '2026-12-09',
            'payment_method': 'cash',
            'reference': 'CROSS-SCHOOL',
        })
        self.assertEqual(response.status_code, 400)
        self.assertFalse(Payment.objects.filter(reference='CROSS-SCHOOL').exists())

    def test_enrollment_movement_keeps_history(self):
        enrollment = Enrollment.objects.create(
            school=self.school,
            student=self.student,
            class_group=self.class_group,
            school_year=self.year,
            status='active',
        )
        response = self.client.post(
            f'/api/enrollments/{enrollment.id}/movement/',
            {
                'movement': 'suspension',
                'reason': 'Suspension administrative',
            },
        )
        self.assertEqual(response.status_code, 200)
        enrollment.refresh_from_db()
        self.assertEqual(enrollment.status, 'suspended')
        self.assertTrue(
            EnrollmentMovement.objects.filter(
                enrollment=enrollment,
                movement='suspension',
            ).exists()
        )
