from rest_framework import serializers
from core.serializers import TenantModelSerializer

from .models import (
    Discount, FeeCategory, Payment, PaymentCorrection, PriorYearBalance,
    Receipt, Scholarship, StudentFee,
)


class FeeCategorySerializer(TenantModelSerializer):
    class Meta:
        model = FeeCategory
        fields = '__all__'


class StudentFeeSerializer(TenantModelSerializer):
    class Meta:
        model = StudentFee
        fields = '__all__'


class PaymentSerializer(TenantModelSerializer):
    class Meta:
        model = Payment
        fields = '__all__'
        read_only_fields = ['status', 'school']

    def validate_amount(self, value):
        if value <= 0:
            raise serializers.ValidationError('Le montant doit être supérieur à zéro.')
        return value


class ReceiptSerializer(TenantModelSerializer):
    class Meta:
        model = Receipt
        fields = '__all__'
        read_only_fields = ['number', 'issued_at']


class ScholarshipSerializer(TenantModelSerializer):
    class Meta:
        model = Scholarship
        fields = '__all__'
        read_only_fields = ['granted_by']


class DiscountSerializer(TenantModelSerializer):
    class Meta:
        model = Discount
        fields = '__all__'
        read_only_fields = ['granted_by', 'granted_at']


class PriorYearBalanceSerializer(TenantModelSerializer):
    class Meta:
        model = PriorYearBalance
        fields = '__all__'


class PaymentCorrectionSerializer(TenantModelSerializer):
    class Meta:
        model = PaymentCorrection
        fields = '__all__'
        read_only_fields = ['corrected_by', 'corrected_at']
