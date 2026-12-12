from rest_framework.routers import DefaultRouter

from .views import (
    DiscountViewSet, FeeCategoryViewSet, PaymentCorrectionViewSet, PaymentViewSet,
    PriorYearBalanceViewSet, ReceiptViewSet, ScholarshipViewSet, StudentFeeViewSet,
)

router = DefaultRouter()
router.register('fee-categories', FeeCategoryViewSet, basename='fee-category')
router.register('student-fees', StudentFeeViewSet, basename='student-fee')
router.register('payments', PaymentViewSet, basename='payment')
router.register('receipts', ReceiptViewSet, basename='receipt')
router.register('scholarships', ScholarshipViewSet, basename='scholarship')
router.register('discounts', DiscountViewSet, basename='discount')
router.register('prior-year-balances', PriorYearBalanceViewSet, basename='prior-year-balance')
router.register('payment-corrections', PaymentCorrectionViewSet, basename='payment-correction')
urlpatterns = router.urls
