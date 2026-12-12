from rest_framework import serializers
from core.serializers import TenantModelSerializer

from .models import Guardian, Student, StudentGuardian
from accounts.utils import normalize_phone


class GuardianSerializer(TenantModelSerializer):
    class Meta:
        model = Guardian
        fields = '__all__'

    def validate_phone(self, value):
        return normalize_phone(value)


class StudentSerializer(TenantModelSerializer):
    class Meta:
        model = Student
        fields = '__all__'


class StudentGuardianSerializer(TenantModelSerializer):
    guardian_name = serializers.SerializerMethodField()
    guardian_phone = serializers.CharField(source='guardian.phone', read_only=True)
    student_name = serializers.SerializerMethodField()
    parent_account_verified = serializers.SerializerMethodField()

    class Meta:
        model = StudentGuardian
        fields = '__all__'

    def get_guardian_name(self, obj):
        return f'{obj.guardian.first_name} {obj.guardian.last_name}'.strip()

    def get_student_name(self, obj):
        return f'{obj.student.first_name} {obj.student.last_name}'.strip()

    def get_parent_account_verified(self, obj):
        from accounts.models import User
        phone = normalize_phone(getattr(obj.guardian, 'phone', ''))
        candidates = [p for p in {getattr(obj.guardian, 'phone', ''), phone} if p]
        if not candidates:
            return False
        return User.objects.filter(
            school_id=obj.school_id,
            role='parent',
            phone_verified=True,
            phone__in=candidates,
        ).exists()
