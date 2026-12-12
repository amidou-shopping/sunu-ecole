from core.serializers import TenantModelSerializer
from .models import StaffMember, StaffAssignment


class StaffMemberSerializer(TenantModelSerializer):
    class Meta:
        model = StaffMember
        fields = '__all__'


class StaffAssignmentSerializer(TenantModelSerializer):
    class Meta:
        model = StaffAssignment
        fields = '__all__'
