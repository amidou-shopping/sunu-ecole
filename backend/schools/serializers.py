from rest_framework import serializers
from core.serializers import TenantModelSerializer

from .models import School, SchoolYear, Cycle


class SchoolSerializer(serializers.ModelSerializer):
    class Meta:
        model = School
        fields = '__all__'


class SchoolYearSerializer(TenantModelSerializer):
    class Meta:
        model = SchoolYear
        fields = '__all__'

    def validate(self, attrs):
        attrs = super().validate(attrs)
        start_date = attrs.get('start_date', getattr(self.instance, 'start_date', None))
        end_date = attrs.get('end_date', getattr(self.instance, 'end_date', None))
        if start_date and end_date and start_date >= end_date:
            raise serializers.ValidationError({
                'end_date': 'La date de fin doit être postérieure à la date de début.'
            })

        request = self.context.get('request')
        school_id = getattr(getattr(request, 'user', None), 'school_id', None)
        is_active = attrs.get('is_active', getattr(self.instance, 'is_active', False))
        if is_active and school_id is not None:
            active_years = SchoolYear.objects.filter(school_id=school_id, is_active=True)
            if self.instance:
                active_years = active_years.exclude(pk=self.instance.pk)
            if active_years.exists():
                raise serializers.ValidationError({
                    'is_active': 'Désactivez l’année scolaire active avant d’en activer une autre.'
                })
        return attrs


class CycleSerializer(TenantModelSerializer):
    class Meta:
        model = Cycle
        fields = '__all__'
