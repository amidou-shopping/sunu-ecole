from rest_framework.routers import DefaultRouter
from .views import StaffMemberViewSet, StaffAssignmentViewSet

router = DefaultRouter()
router.register('staff', StaffMemberViewSet, basename='staff')
router.register('staff-assignments', StaffAssignmentViewSet, basename='staff-assignment')

urlpatterns = router.urls
