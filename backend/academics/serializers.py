from rest_framework import serializers
from core.serializers import TenantModelSerializer

from .models import (
    Attendance, ClassGroup, Enrollment, EnrollmentMovement, Evaluation, Grade,
    GradingPeriod, Level, Subject,
)


class LevelSerializer(TenantModelSerializer):
    class Meta:
        model = Level
        fields = '__all__'


class ClassGroupSerializer(TenantModelSerializer):
    class Meta:
        model = ClassGroup
        fields = '__all__'


class SubjectSerializer(TenantModelSerializer):
    class Meta:
        model = Subject
        fields = '__all__'


class EnrollmentSerializer(TenantModelSerializer):
    class Meta:
        model = Enrollment
        fields = '__all__'


class GradingPeriodSerializer(TenantModelSerializer):
    class Meta:
        model = GradingPeriod
        fields = '__all__'


class EvaluationSerializer(TenantModelSerializer):
    class Meta:
        model = Evaluation
        fields = '__all__'


class GradeSerializer(TenantModelSerializer):
    class Meta:
        model = Grade
        fields = '__all__'
        read_only_fields = ['school']

    def validate(self, attrs):
        attrs = super().validate(attrs)
        status_value = attrs.get('status', getattr(self.instance, 'status', 'missing'))
        score = attrs.get('score', getattr(self.instance, 'score', None))
        if status_value == 'present' and score is None:
            raise serializers.ValidationError('Une note est requise pour un élève présent.')
        if status_value != 'present' and score is not None:
            raise serializers.ValidationError('Une note chiffrée est réservée à un élève présent.')
        evaluation = attrs.get('evaluation', getattr(self.instance, 'evaluation', None))
        student = attrs.get('student', getattr(self.instance, 'student', None))
        if score is not None:
            if evaluation and score < 0:
                raise serializers.ValidationError('La note ne peut pas être négative.')
            if evaluation and score > evaluation.max_score:
                raise serializers.ValidationError('La note dépasse le barème de l’évaluation.')
        if evaluation and student:
            enrollment_exists = Enrollment.objects.filter(
                school_id=evaluation.school_id,
                student=student,
                class_group=evaluation.class_group,
                school_year=evaluation.period.school_year,
                status='active',
            ).exists()
            if not enrollment_exists:
                raise serializers.ValidationError(
                    'Cet élève n’est pas inscrit dans la classe de cette évaluation.'
                )
        return attrs


class AttendanceSerializer(TenantModelSerializer):
    student_registration_number = serializers.CharField(source='student.registration_number', read_only=True)
    student_first_name = serializers.CharField(source='student.first_name', read_only=True)
    student_last_name = serializers.CharField(source='student.last_name', read_only=True)

    class Meta:
        model = Attendance
        fields = '__all__'


class EnrollmentMovementSerializer(TenantModelSerializer):
    class Meta:
        model = EnrollmentMovement
        fields = '__all__'
        read_only_fields = ['performed_by', 'performed_at']
