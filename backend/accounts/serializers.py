from django.contrib.auth import authenticate
from rest_framework import serializers

from .models import User
from .utils import normalize_phone


class LoginSerializer(serializers.Serializer):
    username = serializers.CharField(required=False)
    phone = serializers.CharField(required=False)
    password = serializers.CharField(write_only=True)

    def validate(self, attrs):
        identity = attrs.get('username') or attrs.get('phone')
        if not identity:
            raise serializers.ValidationError('Identifiant requis.')
        if attrs.get('phone'):
            user = User.objects.filter(phone=identity).first()
            username = user.username if user else None
        else:
            username = identity
        user = authenticate(username=username, password=attrs['password'])
        if not user:
            raise serializers.ValidationError('Identifiants invalides.')
        attrs['user'] = user
        return attrs


class UserSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, required=False, allow_blank=False)

    class Meta:
        model = User
        fields = [
            'id', 'username', 'first_name', 'last_name', 'email', 'phone',
            'phone_verified', 'role', 'school', 'is_active', 'password',
        ]
        read_only_fields = ['id', 'school']

    def validate_phone(self, value):
        return normalize_phone(value) or None

    def create(self, validated_data):
        password = validated_data.pop('password', None)
        user = User(**validated_data)
        if password:
            user.set_password(password)
        else:
            user.set_unusable_password()
        user.save()
        return user

    def update(self, instance, validated_data):
        password = validated_data.pop('password', None)
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        if password:
            instance.set_password(password)
        instance.save()
        return instance
