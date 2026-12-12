from django.db import models
from django.conf import settings

from core.models import TenantModel


class Announcement(TenantModel):
    title = models.CharField(max_length=200)
    content = models.TextField()
    published_at = models.DateTimeField(auto_now_add=True)
    is_active = models.BooleanField(default=True)


class Notification(TenantModel):
    recipient = models.ForeignKey('accounts.User', on_delete=models.CASCADE)
    channel = models.CharField(max_length=20, choices=(('sms', 'SMS'), ('email', 'E-mail')))
    subject = models.CharField(max_length=200, blank=True)
    message = models.TextField()
    sent_at = models.DateTimeField(null=True, blank=True)
    status = models.CharField(
        max_length=20,
        choices=(('pending', 'En attente'), ('sent', 'Envoyé'), ('failed', 'Échec')),
        default='pending',
    )
    provider_message_id = models.CharField(max_length=100, blank=True)
    error = models.TextField(blank=True)


def send_sms(phone: str, message: str) -> dict:
    """
    Minimal SMS gateway hook. Configure SAMA_ECOLE_SMS_URL and SAMA_ECOLE_SMS_TOKEN
    to enable real delivery. Returns {'status': 'sent'|'skipped'|'failed', ...}.
    """
    url = getattr(settings, 'SMS_GATEWAY_URL', '')
    token = getattr(settings, 'SMS_GATEWAY_TOKEN', '')
    if not url or not token:
        return {'status': 'skipped', 'detail': 'Passerelle SMS non configurée.'}
    try:
        import json
        from urllib import request as urlrequest

        payload = json.dumps({
            'to': phone,
            'message': message,
            'sender': getattr(settings, 'SMS_SENDER_NAME', 'SamaEcole'),
        }).encode('utf-8')
        req = urlrequest.Request(
            url,
            data=payload,
            headers={
                'Content-Type': 'application/json',
                'Authorization': f'Bearer {token}',
            },
            method='POST',
        )
        with urlrequest.urlopen(req, timeout=10) as resp:
            body = resp.read().decode('utf-8', errors='ignore')
        return {'status': 'sent', 'provider_message_id': body[:100]}
    except Exception as exc:
        return {'status': 'failed', 'detail': str(exc)}
