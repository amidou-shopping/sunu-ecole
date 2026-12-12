from decimal import Decimal
from django.db import transaction
from django.db.models import Sum
from django.http import HttpResponse
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas
from reportlab.lib.units import mm
import io
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework.decorators import action
from rest_framework.response import Response

from core.viewsets import TenantViewSet
from .models import (
    Discount, FeeCategory, Payment, PaymentCorrection, PriorYearBalance,
    Receipt, Scholarship, StudentFee,
)
from .serializers import (
    DiscountSerializer, FeeCategorySerializer, PaymentCorrectionSerializer,
    PaymentSerializer, PriorYearBalanceSerializer, ReceiptSerializer,
    ScholarshipSerializer, StudentFeeSerializer,
)


class FeeCategoryViewSet(TenantViewSet):
    queryset = FeeCategory.objects.all()
    serializer_class = FeeCategorySerializer


class StudentFeeViewSet(TenantViewSet):
    queryset = StudentFee.objects.select_related('student', 'category').all()
    serializer_class = StudentFeeSerializer
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ['student', 'category']


class PaymentViewSet(TenantViewSet):
    queryset = Payment.objects.select_related('student').all()
    serializer_class = PaymentSerializer
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ['student', 'status', 'payment_method', 'payment_date']

    def perform_create(self, serializer):
        with transaction.atomic():
            payment = serializer.save(school_id=getattr(self.request.user, 'school_id', None))
            Receipt.objects.create(
                school_id=payment.school_id,
                payment=payment,
                number=f'REC-{payment.id}',
            )

    @action(detail=True, methods=['post'])
    def cancel(self, request, pk=None):
        payment = self.get_object()
        if payment.status == 'cancelled':
            return Response({'detail': 'Ce paiement est déjà annulé.'}, status=400)
        reason = request.data.get('reason', '').strip()
        if not reason:
            return Response({'detail': 'Un motif est obligatoire.'}, status=400)
        with transaction.atomic():
            PaymentCorrection.objects.create(
                school_id=payment.school_id,
                payment=payment,
                amount_delta=-payment.amount,
                reason=reason,
                corrected_by=request.user,
            )
            payment.status = 'cancelled'
            payment.save(update_fields=['status', 'updated_at'])
        return Response(PaymentSerializer(payment).data)


class ReceiptViewSet(TenantViewSet):
    queryset = Receipt.objects.select_related('payment', 'payment__student').all()
    serializer_class = ReceiptSerializer
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ['payment']

    @action(detail=True, methods=['get'])
    def pdf(self, request, pk=None):
        receipt = self.get_object()
        payment = receipt.payment
        buffer = io.BytesIO()
        pdf = canvas.Canvas(buffer, pagesize=A4)
        width, height = A4
        pdf.setFont('Helvetica-Bold', 18)
        pdf.drawString(20 * mm, height - 25 * mm, str(receipt.school.name))
        pdf.setFont('Helvetica-Bold', 14)
        pdf.drawString(20 * mm, height - 45 * mm, f'Reçu {receipt.number}')
        pdf.setFont('Helvetica', 11)
        pdf.drawString(20 * mm, height - 60 * mm, f'Élève : {payment.student.first_name} {payment.student.last_name}')
        pdf.drawString(20 * mm, height - 70 * mm, f'Matricule : {payment.student.registration_number}')
        pdf.drawString(20 * mm, height - 80 * mm, f'Montant payé : {payment.amount} FCFA')
        pdf.drawString(20 * mm, height - 90 * mm, f'Date : {payment.payment_date.isoformat()}')
        pdf.drawString(20 * mm, height - 100 * mm, f'Mode : {payment.payment_method}')
        pdf.drawString(20 * mm, height - 110 * mm, f'Référence : {payment.reference}')
        pdf.drawString(20 * mm, height - 130 * mm, 'Document généré automatiquement par SamaÉcole')
        pdf.save()
        buffer.seek(0)
        response = HttpResponse(buffer.read(), content_type='application/pdf')
        response['Content-Disposition'] = f'attachment; filename="{receipt.number}.pdf"'
        return response


class ScholarshipViewSet(TenantViewSet):
    queryset = Scholarship.objects.select_related('student', 'granted_by').all()
    serializer_class = ScholarshipSerializer

    def perform_create(self, serializer):
        serializer.save(granted_by=self.request.user)


class DiscountViewSet(TenantViewSet):
    queryset = Discount.objects.select_related('student', 'granted_by').all()
    serializer_class = DiscountSerializer

    def perform_create(self, serializer):
        serializer.save(granted_by=self.request.user)


class PriorYearBalanceViewSet(TenantViewSet):
    queryset = PriorYearBalance.objects.select_related('student').all()
    serializer_class = PriorYearBalanceSerializer


class PaymentCorrectionViewSet(TenantViewSet):
    queryset = PaymentCorrection.objects.select_related('payment', 'corrected_by').all()
    serializer_class = PaymentCorrectionSerializer
