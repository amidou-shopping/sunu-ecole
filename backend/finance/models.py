from django.db import models

from core.models import TenantModel
from students.models import Student


class FeeCategory(TenantModel):
    name = models.CharField(max_length=100)
    code = models.CharField(max_length=20)


class StudentFee(TenantModel):
    student = models.ForeignKey(Student, on_delete=models.CASCADE)
    category = models.ForeignKey(FeeCategory, on_delete=models.PROTECT)
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    due_date = models.DateField(null=True, blank=True)


class Payment(TenantModel):
    student = models.ForeignKey(Student, on_delete=models.PROTECT)
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    payment_date = models.DateField()
    payment_method = models.CharField(max_length=30)
    reference = models.CharField(max_length=100)
    status = models.CharField(
        max_length=20,
        choices=(('confirmed', 'Confirmé'), ('cancelled', 'Annulé'), ('pending', 'En attente')),
        default='confirmed',
    )


class Receipt(TenantModel):
    payment = models.OneToOneField(Payment, on_delete=models.PROTECT)
    number = models.CharField(max_length=100)
    issued_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-issued_at']


class Scholarship(TenantModel):
    student = models.ForeignKey(Student, on_delete=models.CASCADE)
    name = models.CharField(max_length=150)
    percentage = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
    fixed_amount = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    reason = models.TextField(blank=True)
    valid_from = models.DateField()
    valid_until = models.DateField(null=True, blank=True)
    granted_by = models.ForeignKey(
        'accounts.User',
        on_delete=models.PROTECT,
        related_name='granted_scholarships',
    )


class Discount(TenantModel):
    student = models.ForeignKey(Student, on_delete=models.CASCADE)
    name = models.CharField(max_length=150)
    percentage = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
    fixed_amount = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    reason = models.TextField()
    granted_by = models.ForeignKey(
        'accounts.User',
        on_delete=models.PROTECT,
        related_name='granted_discounts',
    )
    granted_at = models.DateTimeField(auto_now_add=True)


class PriorYearBalance(TenantModel):
    student = models.ForeignKey(Student, on_delete=models.CASCADE)
    school_year_name = models.CharField(max_length=20)
    amount_due = models.DecimalField(max_digits=12, decimal_places=2)


class PaymentCorrection(TenantModel):
    payment = models.ForeignKey(Payment, on_delete=models.PROTECT, related_name='corrections')
    amount_delta = models.DecimalField(max_digits=12, decimal_places=2)
    reason = models.TextField()
    corrected_by = models.ForeignKey(
        'accounts.User',
        on_delete=models.PROTECT,
        related_name='payment_corrections',
    )
    corrected_at = models.DateTimeField(auto_now_add=True)
