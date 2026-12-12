from rest_framework.routers import DefaultRouter

from .views import (
    AttendanceViewSet, ClassGroupViewSet, EnrollmentViewSet, EvaluationViewSet,
    EnrollmentMovementViewSet, GradeViewSet, GradingPeriodViewSet, LevelViewSet, ReportCardViewSet,
    SubjectViewSet,
)

router = DefaultRouter()
router.register('levels', LevelViewSet, basename='level')
router.register('classes', ClassGroupViewSet, basename='class')
router.register('subjects', SubjectViewSet, basename='subject')
router.register('enrollments', EnrollmentViewSet, basename='enrollment')
router.register('enrollment-movements', EnrollmentMovementViewSet, basename='enrollment-movement')
router.register('grading-periods', GradingPeriodViewSet, basename='grading-period')
router.register('evaluations', EvaluationViewSet, basename='evaluation')
router.register('grades', GradeViewSet, basename='grade')
router.register('attendance', AttendanceViewSet, basename='attendance')
router.register('report-cards', ReportCardViewSet, basename='report-card')
urlpatterns = router.urls
