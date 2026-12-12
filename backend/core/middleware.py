from accounts.models import AuditLog
from core.tenancy import set_current_school


class TenantContextMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        school_id = None
        if getattr(request, 'user', None) and request.user.is_authenticated:
            school_id = getattr(request.user, 'school_id', None)
        set_current_school(school_id)
        response = self.get_response(request)
        user = getattr(request, 'user', None)
        if user and user.is_authenticated and request.method in {'POST', 'PUT', 'PATCH', 'DELETE'}:
            sensitive_paths = ('/api/payments/', '/api/students/', '/api/grades/', '/api/enrollments/')
            if request.path.startswith(sensitive_paths):
                AuditLog.objects.create(
                    school_id=getattr(user, 'school_id', None),
                    user=user,
                    action=request.method,
                    object_type=request.path.split('/')[2] if len(request.path.split('/')) > 2 else 'api',
                    ip_address=request.META.get('REMOTE_ADDR'),
                    details={'path': request.path, 'status': response.status_code},
                )
        return response
