from django_filters.rest_framework import DjangoFilterBackend
from django.utils import timezone
from rest_framework import filters
from rest_framework.decorators import action
from rest_framework.response import Response

from core.viewsets import TenantViewSet
from communications.models import send_sms
from .models import Announcement, Notification
from .serializers import AnnouncementSerializer, NotificationSerializer


class AnnouncementViewSet(TenantViewSet):
    queryset = Announcement.objects.all().order_by('-published_at')
    serializer_class = AnnouncementSerializer
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ['is_active']


class NotificationViewSet(TenantViewSet):
    queryset = Notification.objects.select_related('recipient').all().order_by('-id')
    serializer_class = NotificationSerializer
    filter_backends = [DjangoFilterBackend, filters.SearchFilter]
    filterset_fields = ['recipient', 'channel', 'sent_at', 'status']
    search_fields = ['subject', 'message', 'recipient__username', 'recipient__phone']

    def perform_create(self, serializer):
        notification = serializer.save()
        self._dispatch(notification)

    @action(detail=True, methods=['post'])
    def send(self, request, pk=None):
        notification = self.get_object()
        self._dispatch(notification, force=True)
        notification.refresh_from_db()
        return Response(NotificationSerializer(notification).data)

    def _dispatch(self, notification, force=False):
        if notification.status == 'sent' and not force:
            return
        if notification.channel != 'sms':
            # Email delivery can be plugged in later; keep a safe pending state.
            return
        phone = notification.recipient.phone
        if not phone:
            notification.status = 'failed'
            notification.error = 'Destinataire sans numéro de téléphone.'
            notification.save(update_fields=['status', 'error', 'updated_at'])
            return
        result = send_sms(phone, notification.message)
        if result['status'] == 'sent':
            notification.status = 'sent'
            notification.sent_at = timezone.now()
            notification.provider_message_id = result.get('provider_message_id', '')
            notification.error = ''
            notification.save(update_fields=['status', 'sent_at', 'provider_message_id', 'error', 'updated_at'])
        elif result['status'] == 'failed':
            notification.status = 'failed'
            notification.error = result.get('detail', 'Échec envoi SMS.')
            notification.save(update_fields=['status', 'error', 'updated_at'])
        else:
            # skipped (not configured) - keep pending for visibility
            notification.error = result.get('detail', '')
            notification.save(update_fields=['error', 'updated_at'])
