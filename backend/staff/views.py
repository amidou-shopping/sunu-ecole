from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import filters

from core.viewsets import TenantViewSet
from .models import StaffMember, StaffAssignment
from .serializers import StaffMemberSerializer, StaffAssignmentSerializer


class StaffMemberViewSet(TenantViewSet):
    queryset = StaffMember.objects.select_related('user').prefetch_related('subjects').all()
    serializer_class = StaffMemberSerializer
    filter_backends = [DjangoFilterBackend, filters.SearchFilter]
    filterset_fields = ['role', 'status', 'user']
    search_fields = ['staff_number', 'first_name', 'last_name', 'phone', 'email']


class StaffAssignmentViewSet(TenantViewSet):
    queryset = StaffAssignment.objects.select_related('staff', 'class_group', 'subject').all()
    serializer_class = StaffAssignmentSerializer
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ['staff', 'class_group', 'subject', 'is_main_teacher']
