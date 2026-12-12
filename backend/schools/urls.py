from rest_framework.routers import DefaultRouter

from .views import SchoolViewSet, SchoolYearViewSet, CycleViewSet

router = DefaultRouter()
router.register('schools', SchoolViewSet, basename='school')
router.register('school-years', SchoolYearViewSet, basename='school-year')
router.register('cycles', CycleViewSet, basename='cycle')

urlpatterns = router.urls
