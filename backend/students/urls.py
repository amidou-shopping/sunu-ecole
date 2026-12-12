from rest_framework.routers import DefaultRouter

from .views import GuardianViewSet, StudentViewSet, StudentGuardianViewSet

router = DefaultRouter()
router.register('guardians', GuardianViewSet, basename='guardian')
router.register('students', StudentViewSet, basename='student')
router.register('student-guardians', StudentGuardianViewSet, basename='student-guardian')
urlpatterns = router.urls
