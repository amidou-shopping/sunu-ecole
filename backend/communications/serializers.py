from rest_framework import serializers
from core.serializers import TenantModelSerializer

from .models import Announcement, Notification


class AnnouncementSerializer(TenantModelSerializer):
    class Meta:
        model = Announcement
        fields = '__all__'


class NotificationSerializer(TenantModelSerializer):
    class Meta:
        model = Notification
        fields = '__all__'
