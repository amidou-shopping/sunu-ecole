from rest_framework import permissions, viewsets
from rest_framework.exceptions import PermissionDenied
from .tenancy import set_current_school


class TenantRolePermission(permissions.BasePermission):
    read_only_roles = {
        'student': {'teacher', 'supervisor'},
        'enrollment': {'teacher'},
        'schoolyear': {'teacher'},
        'classgroup': {'teacher'},
        'subject': {'teacher'},
        'gradingperiod': {'teacher'},
    }

    module_roles = {
        'student': {'director', 'secretary'},
        'guardian': {'director', 'secretary'},
        'studentguardian': {'director', 'secretary'},
        'enrollment': {'director', 'secretary'},
        'enrollmentmovement': {'director', 'secretary'},
        'schoolyear': {'director'},
        'cycle': {'director'},
        'level': {'director'},
        'classgroup': {'director'},
        'subject': {'director'},
        'gradingperiod': {'director'},
        'evaluation': {'director', 'teacher'},
        'grade': {'director', 'teacher'},
        'attendance': {'director', 'teacher', 'supervisor'},
        'feecategory': {'director', 'accountant'},
        'studentfee': {'director', 'accountant'},
        'payment': {'director', 'accountant'},
        'receipt': {'director', 'accountant'},
        'scholarship': {'director', 'accountant'},
        'discount': {'director', 'accountant'},
        'prioryearbalance': {'director', 'accountant'},
        'paymentcorrection': {'director', 'accountant'},
        'announcement': {'director', 'secretary'},
        'notification': {'director', 'secretary'},
        'user': {'director'},
        'staffmember': {'director', 'secretary'},
        'staffassignment': {'director', 'secretary'},
    }

    def has_permission(self, request, view):
        user = request.user
        if not user or not user.is_authenticated:
            return False
        if user.is_superuser:
            return True
        model = getattr(getattr(view, 'queryset', None), 'model', None)
        if model is None:
            return True
        if model._meta.label == 'schools.School':
            if getattr(view, 'action', None) == 'create':
                return user.role == 'super_admin'
            return user.role in {'director', 'super_admin'}
        allowed_roles = self.module_roles.get(model._meta.model_name, {'director'})
        if request.method in permissions.SAFE_METHODS:
            allowed_roles = allowed_roles | self.read_only_roles.get(model._meta.model_name, set())
        return user.role in allowed_roles


class TenantViewSet(viewsets.ModelViewSet):
    permission_classes = [permissions.IsAuthenticated, TenantRolePermission]

    def initial(self, request, *args, **kwargs):
        super().initial(request, *args, **kwargs)
        set_current_school(getattr(request.user, 'school_id', None))

    def get_queryset(self):
        queryset = super().get_queryset()
        school_id = getattr(self.request.user, 'school_id', None)
        if self.request.user.is_superuser:
            return queryset
        if school_id is None:
            return queryset.none()
        return queryset.filter(school_id=school_id)

    def perform_create(self, serializer):
        school_id = getattr(self.request.user, 'school_id', None)
        if school_id is not None:
            serializer.save(school_id=school_id)
        else:
            serializer.save()

