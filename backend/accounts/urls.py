from django.urls import path
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import TokenRefreshView

from .views import LoginView, MeView, ParentDashboardView, ParentReceiptPdfView, ParentReportCardPdfView, PhoneOtpRequestView, PhoneOtpVerifyView, UserViewSet

router = DefaultRouter()
router.register('users', UserViewSet, basename='user')

urlpatterns = [
    path('auth/login/', LoginView.as_view()),
    path('auth/me/', MeView.as_view()),
    path('auth/refresh/', TokenRefreshView.as_view()),
    path('auth/phone/request/', PhoneOtpRequestView.as_view()),
    path('auth/phone/verify/', PhoneOtpVerifyView.as_view()),
    path('parent/dashboard/', ParentDashboardView.as_view()),
    path('parent/students/<uuid:student_id>/report-card/pdf/', ParentReportCardPdfView.as_view()),
    path('parent/receipts/<uuid:receipt_id>/pdf/', ParentReceiptPdfView.as_view()),
] + router.urls
