from rest_framework import serializers


class TenantModelSerializer(serializers.ModelSerializer):
    def get_fields(self):
        fields = super().get_fields()
        if 'school' in fields:
            fields['school'].read_only = True
        return fields

    def validate(self, attrs):
        request = self.context.get('request')
        school_id = getattr(getattr(request, 'user', None), 'school_id', None)
        if school_id is None:
            return super().validate(attrs)
        for field_name, value in attrs.items():
            if field_name == 'school':
                continue
            related_values = value if isinstance(value, (list, tuple)) else [value]
            for related_value in related_values:
                related_school_id = getattr(related_value, 'school_id', None)
                if related_school_id is not None and related_school_id != school_id:
                    raise serializers.ValidationError({
                        field_name: 'Cette donnée appartient à un autre établissement.'
                    })
        return super().validate(attrs)
