from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import filters
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.parsers import MultiPartParser
from django.http import HttpResponse
from openpyxl import Workbook, load_workbook
import csv
import io

from core.viewsets import TenantViewSet
from .models import Guardian, Student, StudentGuardian
from .serializers import GuardianSerializer, StudentSerializer, StudentGuardianSerializer


class GuardianViewSet(TenantViewSet):
    queryset = Guardian.objects.all()
    serializer_class = GuardianSerializer
    filter_backends = [DjangoFilterBackend, filters.SearchFilter]
    search_fields = ['first_name', 'last_name', 'phone']


class StudentViewSet(TenantViewSet):
    queryset = Student.objects.select_related('school').all()
    serializer_class = StudentSerializer
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_fields = ['registration_number']
    search_fields = ['registration_number', 'first_name', 'last_name']
    ordering_fields = ['first_name', 'last_name', 'created_at']

    @action(detail=False, methods=['get'])
    def export(self, request):
        output = io.BytesIO()
        workbook = Workbook()
        sheet = workbook.active
        sheet.title = 'Élèves'
        sheet.append(['Matricule', 'Prénom', 'Nom', 'Date de naissance', 'Lieu de naissance'])
        for student in self.get_queryset():
            sheet.append([
                student.registration_number,
                student.first_name,
                student.last_name,
                student.birth_date,
                student.birth_place,
            ])
        workbook.save(output)
        output.seek(0)
        response = HttpResponse(
            output.read(),
            content_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        )
        response['Content-Disposition'] = 'attachment; filename="eleves.xlsx"'
        return response

    @action(detail=False, methods=['post'], parser_classes=[MultiPartParser])
    def import_students(self, request):
        upload = request.FILES.get('file')
        if not upload:
            return Response({'detail': 'Fichier requis.'}, status=400)
        if upload.name.lower().endswith('.csv'):
            decoded = upload.read().decode('utf-8-sig')
            rows = list(csv.DictReader(io.StringIO(decoded)))
        else:
            workbook = load_workbook(upload, read_only=True)
            sheet = workbook.active
            headers = [str(cell.value).strip() if cell.value else '' for cell in next(sheet.iter_rows())]
            rows = []
            for values in sheet.iter_rows(min_row=2, values_only=True):
                rows.append(dict(zip(headers, values)))

        school_id = request.user.school_id
        created = 0
        duplicates = []
        errors = []
        for index, row in enumerate(rows, start=2):
            registration = str(row.get('Matricule') or row.get('registration_number') or '').strip()
            first_name = str(row.get('Prénom') or row.get('first_name') or '').strip()
            last_name = str(row.get('Nom') or row.get('last_name') or '').strip()
            if not registration or not first_name or not last_name:
                errors.append({'line': index, 'error': 'Matricule, prénom et nom requis.'})
                continue
            if Student.objects.filter(school_id=school_id, registration_number=registration).exists():
                duplicates.append(registration)
                continue
            Student.objects.create(
                school_id=school_id,
                registration_number=registration,
                first_name=first_name,
                last_name=last_name,
            )
            created += 1
        return Response({
            'created': created,
            'duplicates': duplicates,
            'errors': errors,
            'preview_count': len(rows),
        })


class StudentGuardianViewSet(TenantViewSet):
    queryset = StudentGuardian.objects.select_related('student', 'guardian').all()
    serializer_class = StudentGuardianSerializer
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ['student', 'guardian', 'is_primary']
