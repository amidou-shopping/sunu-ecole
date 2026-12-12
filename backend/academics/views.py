from rest_framework import filters
from rest_framework.decorators import action
from rest_framework.response import Response
from django.db.models import Sum
from django_filters.rest_framework import DjangoFilterBackend
from django.db import transaction
from django.http import HttpResponse
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas
from reportlab.lib.units import mm
import io

from core.viewsets import TenantViewSet
from .models import (
    Attendance, ClassGroup, Enrollment, EnrollmentMovement, Evaluation, Grade,
    GradingPeriod, Level, Subject,
)
from .serializers import (
    AttendanceSerializer, ClassGroupSerializer, EnrollmentSerializer, EvaluationSerializer,
    GradeSerializer, GradingPeriodSerializer, LevelSerializer, SubjectSerializer,
    EnrollmentMovementSerializer,
)


class LevelViewSet(TenantViewSet):
    queryset = Level.objects.all()
    serializer_class = LevelSerializer


class ClassGroupViewSet(TenantViewSet):
    queryset = ClassGroup.objects.select_related('school_year', 'level').order_by(
        'level__name', 'name'
    )
    serializer_class = ClassGroupSerializer
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ['school_year', 'level']


class SubjectViewSet(TenantViewSet):
    queryset = Subject.objects.all()
    serializer_class = SubjectSerializer
    filter_backends = [filters.SearchFilter]
    search_fields = ['name', 'code']


class EnrollmentViewSet(TenantViewSet):
    queryset = Enrollment.objects.select_related('student', 'class_group', 'school_year').all()
    serializer_class = EnrollmentSerializer
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ['student', 'class_group', 'school_year', 'status']

    @action(detail=True, methods=['post'])
    def movement(self, request, pk=None):
        enrollment = self.get_object()
        movement_type = request.data.get('movement')
        allowed = dict(EnrollmentMovement.MOVEMENT_CHOICES)
        if movement_type not in allowed:
            return Response({'detail': 'Type de mouvement invalide.'}, status=400)
        to_class_id = request.data.get('to_class')
        if movement_type in {'class_change', 're_registered', 'registered'} and not to_class_id:
            return Response({'detail': 'La classe de destination est requise.'}, status=400)
        to_class = None
        if to_class_id:
            to_class = ClassGroup.objects.filter(
                school_id=request.user.school_id,
                id=to_class_id,
            ).first()
            if not to_class:
                return Response({'detail': 'Classe introuvable.'}, status=404)
        status_map = {
            'withdrawal': 'transferred',
            'suspension': 'suspended',
            'reinstatement': 'active',
            'registered': 'active',
            're_registered': 'active',
            'class_change': 'active',
        }
        if movement_type in status_map:
            enrollment.status = status_map[movement_type]
        if to_class:
            enrollment.class_group = to_class
        enrollment.save()
        movement = EnrollmentMovement.objects.create(
            school_id=request.user.school_id,
            student=enrollment.student,
            enrollment=enrollment,
            movement=movement_type,
            reason=request.data.get('reason', ''),
            from_class_id=request.data.get('from_class') or None,
            to_class=to_class,
            performed_by=request.user,
        )
        return Response(EnrollmentMovementSerializer(movement).data)


class EnrollmentMovementViewSet(TenantViewSet):
    queryset = EnrollmentMovement.objects.select_related(
        'student', 'enrollment', 'from_class', 'to_class', 'performed_by'
    ).all()
    serializer_class = EnrollmentMovementSerializer
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ['student', 'movement']

    def perform_create(self, serializer):
        serializer.save(
            school_id=self.request.user.school_id,
            performed_by=self.request.user,
        )


class GradingPeriodViewSet(TenantViewSet):
    queryset = GradingPeriod.objects.all()
    serializer_class = GradingPeriodSerializer


class EvaluationViewSet(TenantViewSet):
    queryset = Evaluation.objects.select_related('class_group', 'subject', 'period').all()
    serializer_class = EvaluationSerializer


class GradeViewSet(TenantViewSet):
    queryset = Grade.objects.select_related('evaluation', 'student').all()
    serializer_class = GradeSerializer
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ['evaluation', 'student', 'status']

    @action(detail=False, methods=['post'])
    def bulk(self, request):
        serializer = GradeSerializer(data=request.data, many=True, context={'request': request})
        serializer.is_valid(raise_exception=True)
        school_id = request.user.school_id
        seen = set()
        for item in serializer.validated_data:
            key = (item['evaluation'].id, item['student'].id)
            if key in seen:
                return Response(
                    {'detail': 'Un élève ne peut apparaître qu’une seule fois par évaluation.'},
                    status=400,
                )
            seen.add(key)
        with transaction.atomic():
            grades = [
                Grade.objects.update_or_create(
                    school_id=school_id,
                    evaluation=item['evaluation'],
                    student=item['student'],
                    defaults={'score': item.get('score'), 'status': item.get('status', 'missing')},
                )[0]
                for item in serializer.validated_data
            ]
        return Response(GradeSerializer(grades, many=True).data, status=201)


class AttendanceViewSet(TenantViewSet):
    queryset = Attendance.objects.select_related('student', 'period').order_by('-date', '-created_at')
    serializer_class = AttendanceSerializer
    filter_backends = [DjangoFilterBackend, filters.SearchFilter]
    filterset_fields = ['student', 'date', 'is_justified']
    search_fields = ['student__registration_number', 'student__first_name', 'student__last_name']

    @action(detail=True, methods=['post'])
    def justify(self, request, pk=None):
        attendance = self.get_object()
        reason = request.data.get('reason', '').strip()
        if not reason:
            return Response({'detail': 'Un motif est obligatoire.'}, status=400)
        attendance.reason = reason
        attendance.is_justified = True
        attendance.save(update_fields=['reason', 'is_justified', 'updated_at'])
        return Response(AttendanceSerializer(attendance).data)


class ReportCardViewSet(TenantViewSet):
    queryset = Grade.objects.all()
    serializer_class = GradeSerializer

    @action(detail=False, methods=['get'], url_path='student/(?P<student_id>[^/.]+)')
    def student_report(self, request, student_id=None):
        grades = self.get_queryset().filter(student_id=student_id).select_related(
            'evaluation__subject', 'evaluation'
        )
        period_id = request.query_params.get('period')
        if period_id:
            grades = grades.filter(evaluation__period_id=period_id)
        subject_totals = {}
        for grade in grades:
            if grade.status != 'present' or grade.score is None:
                continue
            subject = grade.evaluation.subject
            key = subject.id
            weighted_score = grade.score * grade.evaluation.weight
            max_weighted_score = grade.evaluation.max_score * grade.evaluation.weight
            subject_totals.setdefault(key, {'subject': subject.name, 'coefficient': str(subject.coefficient), 'weighted': 0, 'weight': 0})
            subject_totals[key]['weighted'] += float(weighted_score)
            subject_totals[key]['weight'] += float(max_weighted_score)

        subjects = []
        general_weighted = 0
        general_weight = 0
        for item in subject_totals.values():
            average = item['weighted'] / item['weight'] * 20 if item['weight'] else None
            subjects.append({**item, 'average': round(average, 2) if average is not None else None})
            if average is not None:
                general_weighted += average * float(item['coefficient'])
                general_weight += float(item['coefficient'])
        general_average = general_weighted / general_weight if general_weight else None
        return Response({
            'student_id': student_id,
            'subjects': subjects,
            'general_average': round(general_average, 2) if general_average is not None else None,
        })

    @action(detail=False, methods=['get'], url_path='student/(?P<student_id>[^/.]+)/pdf')
    def student_report_pdf(self, request, student_id=None):
        grades = self.get_queryset().filter(student_id=student_id).select_related(
            'evaluation__subject', 'evaluation', 'student'
        )
        period_id = request.query_params.get('period')
        if period_id:
            grades = grades.filter(evaluation__period_id=period_id)
        student = grades.first().student if grades.exists() else None
        if student is None:
            return Response({'detail': 'Aucune note disponible pour cet élève.'}, status=404)

        buffer = io.BytesIO()
        pdf = canvas.Canvas(buffer, pagesize=A4)
        width, height = A4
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
            totals.setdefault(subject.id, {
                'name': subject.name,
                'coefficient': float(subject.coefficient),
                'weighted': 0,
                'weight': 0,
            })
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
