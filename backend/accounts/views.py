from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework import filters
from django.utils import timezone
from datetime import timedelta
import secrets
from django.conf import settings

from core.viewsets import TenantViewSet
from communications.models import send_sms
from .serializers import LoginSerializer, UserSerializer
from .models import LoginAttempt, PhoneOtp, User
from .tokens import issue_user_tokens
from .utils import normalize_phone as _normalize_phone
from students.models import StudentGuardian
from django.http import HttpResponse
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas
from reportlab.lib.units import mm
import io

from academics.models import Attendance, Grade
from finance.models import Payment, Receipt, StudentFee
from students.models import Student


class LoginView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        identity = request.data.get('username') or request.data.get('phone') or ''
        if not serializer.is_valid():
            LoginAttempt.objects.create(
                identity=str(identity),
                successful=False,
                ip_address=request.META.get('REMOTE_ADDR'),
            )
            return Response(serializer.errors, status=400)
        LoginAttempt.objects.create(
            identity=str(identity),
            successful=True,
            ip_address=request.META.get('REMOTE_ADDR'),
        )
        user = serializer.validated_data['user']
        return Response({
            **issue_user_tokens(user),
            'user': UserSerializer(user).data,
        }, status=status.HTTP_200_OK)


class MeView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(UserSerializer(request.user).data)


class PhoneOtpRequestView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        phone = _normalize_phone(request.data.get('phone', ''))
        if not phone:
            return Response({'detail': 'Le numéro de téléphone est requis.'}, status=400)
        if not User.objects.filter(phone=phone, phone_verified=True).exists():
            return Response({'detail': "Ce numéro n'est pas lié à un compte vérifié."}, status=404)
        PhoneOtp.objects.filter(phone=phone, consumed=False).update(consumed=True)
        code = f'{secrets.randbelow(1000000):06d}'
        PhoneOtp.objects.create(
            phone=phone,
            code=code,
            expires_at=timezone.now() + timedelta(minutes=5),
        )
        sms_result = send_sms(phone, f"Votre code SamaÉcole est {code}. Il expire dans 5 minutes.")
        payload = {'detail': 'Code SMS envoyé.' if sms_result['status'] == 'sent' else 'Code généré.'}
        if sms_result['status'] == 'skipped':
            payload['detail'] = "Code généré. La passerelle SMS n'est pas configurée."
        if sms_result['status'] == 'failed':
            payload['detail'] = "Code généré, mais l'envoi SMS a échoué."
        if settings.DEBUG:
            payload['development_code'] = code
        return Response(payload)


class PhoneOtpVerifyView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        phone = request.data.get('phone', '').strip()
        code = request.data.get('code', '').strip()
        otp = PhoneOtp.objects.filter(
            phone=phone,
            code=code,
            consumed=False,
            expires_at__gt=timezone.now(),
        ).order_by('-created_at').first()
        if not otp:
            return Response({'detail': 'Code invalide ou expiré.'}, status=400)
        user = User.objects.filter(phone=phone, phone_verified=True).first()
        if not user:
            return Response({'detail': 'Compte introuvable.'}, status=404)
        otp.consumed = True
        otp.save(update_fields=['consumed'])
        return Response({**issue_user_tokens(user), 'user': UserSerializer(user).data})


def _parent_guard(request):
    if request.user.role != 'parent' or not request.user.phone_verified or not request.user.phone:
        return Response({'detail': 'Compte parent sans numéro vérifié.'}, status=403)
    return None


def _parent_links(request):
    phone = _normalize_phone(request.user.phone)
    phones = list({request.user.phone, phone})
    return StudentGuardian.objects.select_related('student', 'student__school', 'guardian').filter(
        guardian__phone__in=phones,
        school_id=request.user.school_id,
    )


def _parent_has_student(request, student_id):
    return _parent_links(request).filter(student_id=student_id).exists()


class ParentDashboardView(APIView):
    def get(self, request):
        denied = _parent_guard(request)
        if denied:
            return denied

        children = []
        for link in _parent_links(request):
            student = link.student
            grades_qs = Grade.objects.filter(
                school_id=request.user.school_id,
                student=student,
            ).select_related('evaluation__subject', 'evaluation__period').order_by('-updated_at')
            present_grades = grades_qs.filter(status='present', score__isnull=False)
            attendance = Attendance.objects.filter(
                school_id=request.user.school_id,
                student=student,
            ).order_by('-date')
            fees = StudentFee.objects.filter(school_id=request.user.school_id, student=student)
            payments = Payment.objects.filter(school_id=request.user.school_id, student=student, status='confirmed')
            receipts = Receipt.objects.filter(school_id=request.user.school_id, payment__student=student).select_related('payment').order_by('-issued_at')
            children.append({
                'id': str(student.id),
                'registration_number': student.registration_number,
                'first_name': student.first_name,
                'last_name': student.last_name,
                'school': student.school.name,
                'relationship': link.relationship,
                'grades_count': present_grades.count(),
                'absences_count': attendance.filter(is_justified=False).count(),
                'fees_due': sum((fee.amount for fee in fees), 0),
                'paid': sum((payment.amount for payment in payments), 0),
                'recent_grades': [
                    {
                        'subject': g.evaluation.subject.name,
                        'evaluation': g.evaluation.title,
                        'score': str(g.score),
                        'max_score': str(g.evaluation.max_score),
                        'period': g.evaluation.period.name,
                    }
                    for g in present_grades[:5]
                ],
                'recent_absences': [
                    {
                        'date': a.date.isoformat(),
                        'reason': a.reason,
                        'is_justified': a.is_justified,
                    }
                    for a in attendance[:5]
                ],
                'receipts': [
                    {
                        'id': str(r.id),
                        'number': r.number,
                        'amount': str(r.payment.amount),
                        'payment_date': r.payment.payment_date.isoformat(),
                    }
                    for r in receipts[:10]
                ],
            })
        return Response({'children': children})


class ParentReportCardPdfView(APIView):
    def get(self, request, student_id):
        denied = _parent_guard(request)
        if denied:
            return denied
        if not _parent_has_student(request, student_id):
            return Response({'detail': 'Élève introuvable.'}, status=404)
        grades = Grade.objects.filter(school_id=request.user.school_id, student_id=student_id).select_related(
            'evaluation__subject', 'evaluation', 'student', 'student__school'
        )
        period_id = request.query_params.get('period')
        if period_id:
            grades = grades.filter(evaluation__period_id=period_id)
        student = grades.first().student if grades.exists() else Student.objects.filter(school_id=request.user.school_id, id=student_id).first()
        if student is None:
            return Response({'detail': 'Élève introuvable.'}, status=404)
        buffer = io.BytesIO()
        pdf = canvas.Canvas(buffer, pagesize=A4)
        _, height = A4
        pdf.setTitle(f'Bulletin - {student.first_name} {student.last_name}')
        pdf.setFont('Helvetica-Bold', 18)
        pdf.drawString(20 * mm, height - 25 * mm, str(student.school.name))
        pdf.setFont('Helvetica', 11)
        pdf.drawString(20 * mm, height - 35 * mm, f'Bulletin scolaire - {student.first_name} {student.last_name}')
        pdf.drawString(20 * mm, height - 43 * mm, f'Matricule : {student.registration_number}')
        y = height - 60 * mm
        pdf.setFont('Helvetica-Bold', 11)
        pdf.drawString(20 * mm, y, 'Matière')
        pdf.drawString(100 * mm, y, 'Coefficient')
        pdf.drawString(140 * mm, y, 'Moyenne')
        y -= 10 * mm
        totals = {}
        pdf.setFont('Helvetica', 10)
        for grade in grades:
            if grade.status != 'present' or grade.score is None:
                continue
            subject = grade.evaluation.subject
            totals.setdefault(subject.id, {'name': subject.name, 'coefficient': float(subject.coefficient), 'weighted': 0, 'weight': 0})
            totals[subject.id]['weighted'] += float(grade.score * grade.evaluation.weight)
            totals[subject.id]['weight'] += float(grade.evaluation.max_score * grade.evaluation.weight)
        general_weighted = 0
        general_coefficient = 0
        for item in totals.values():
            average = item['weighted'] / item['weight'] * 20 if item['weight'] else 0
            pdf.drawString(20 * mm, y, item['name'][:35])
            pdf.drawString(100 * mm, y, f"{item['coefficient']:g}")
            pdf.drawString(140 * mm, y, f"{average:.2f}/20")
            y -= 8 * mm
            general_weighted += average * item['coefficient']
            general_coefficient += item['coefficient']
        general_average = general_weighted / general_coefficient if general_coefficient else 0
        y -= 8 * mm
        pdf.setFont('Helvetica-Bold', 12)
        pdf.drawString(20 * mm, y, f'Moyenne générale : {general_average:.2f}/20')
        pdf.save()
        buffer.seek(0)
        response = HttpResponse(buffer.read(), content_type='application/pdf')
        response['Content-Disposition'] = f'attachment; filename="bulletin-{student.registration_number}.pdf"'
        return response


class ParentReceiptPdfView(APIView):
    def get(self, request, receipt_id):
        denied = _parent_guard(request)
        if denied:
            return denied
        receipt = Receipt.objects.select_related('payment', 'payment__student', 'school').filter(
            school_id=request.user.school_id, id=receipt_id
        ).first()
        if not receipt or not _parent_has_student(request, receipt.payment.student_id):
            return Response({'detail': 'Reçu introuvable.'}, status=404)
        payment = receipt.payment
        buffer = io.BytesIO()
        pdf = canvas.Canvas(buffer, pagesize=A4)
        _, height = A4
        pdf.setFont('Helvetica-Bold', 18)
        pdf.drawString(20 * mm, height - 25 * mm, str(receipt.school.name))
        pdf.setFont('Helvetica-Bold', 14)
        pdf.drawString(20 * mm, height - 45 * mm, f'Reçu {receipt.number}')
        pdf.setFont('Helvetica', 11)
        pdf.drawString(20 * mm, height - 60 * mm, f'Élève : {payment.student.first_name} {payment.student.last_name}')
        pdf.drawString(20 * mm, height - 70 * mm, f'Matricule : {payment.student.registration_number}')
        pdf.drawString(20 * mm, height - 80 * mm, f'Montant payé : {payment.amount} FCFA')
        pdf.drawString(20 * mm, height - 90 * mm, f'Date : {payment.payment_date.isoformat()}')
        pdf.drawString(20 * mm, height - 100 * mm, f'Mode : {payment.payment_method}')
        pdf.drawString(20 * mm, height - 110 * mm, f'Référence : {payment.reference}')
        pdf.drawString(20 * mm, height - 130 * mm, 'Document généré automatiquement par SamaÉcole')
        pdf.save()
        buffer.seek(0)
        response = HttpResponse(buffer.read(), content_type='application/pdf')
        response['Content-Disposition'] = f'attachment; filename="{receipt.number}.pdf"'
        return response


class UserViewSet(TenantViewSet):
    queryset = User.objects.all().order_by('last_name', 'first_name', 'username')
    serializer_class = UserSerializer
    filter_backends = [filters.SearchFilter]
    search_fields = ['username', 'first_name', 'last_name', 'phone', 'email', 'role']

    def get_queryset(self):
        qs = super().get_queryset()
        role = self.request.query_params.get('role')
        if role:
            qs = qs.filter(role=role)
        return qs
