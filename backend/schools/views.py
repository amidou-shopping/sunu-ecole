from rest_framework import permissions, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from django.db.models import Sum
from django.utils import timezone
from core.viewsets import TenantRolePermission, TenantViewSet

from .models import School, SchoolYear, Cycle
from .serializers import SchoolSerializer, SchoolYearSerializer, CycleSerializer


class SchoolViewSet(viewsets.ModelViewSet):
    queryset = School.objects.all()
    serializer_class = SchoolSerializer
    permission_classes = [permissions.IsAuthenticated, TenantRolePermission]

    def get_queryset(self):
        if self.request.user.is_superuser or self.request.user.role == 'super_admin':
            return School.objects.all()
        if self.request.user.school_id:
            return School.objects.filter(id=self.request.user.school_id)
        return School.objects.none()

    @action(detail=False, methods=['get'])
    def summary(self, request):
        school_id = request.user.school_id
        if not school_id:
            return Response({'detail': 'Établissement requis.'}, status=403)
        from students.models import Student
        from academics.models import Attendance, ClassGroup, Enrollment
        from finance.models import Payment
        payments = Payment.objects.filter(school_id=school_id, status='confirmed')
        summary = {
            'students': Student.objects.filter(school_id=school_id).count(),
            'classes': ClassGroup.objects.filter(school_id=school_id).count(),
            'active_enrollments': Enrollment.objects.filter(school_id=school_id, status='active').count(),
            'attendance_today': Attendance.objects.filter(
                school_id=school_id,
                date=timezone.localdate(),
            ).count(),
            'confirmed_payments': float(payments.aggregate(total=Sum('amount'))['total'] or 0),
        }
        return Response(summary)


class SchoolYearViewSet(TenantViewSet):
    queryset = SchoolYear.objects.all()
    serializer_class = SchoolYearSerializer


class CycleViewSet(TenantViewSet):
    queryset = Cycle.objects.all()
    serializer_class = CycleSerializer
