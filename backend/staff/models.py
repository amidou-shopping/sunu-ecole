from django.db import models
from core.models import TenantModel


class StaffMember(TenantModel):
    ROLE_CHOICES = (
        ('teacher', 'Enseignant'),
        ('secretary', 'Secrétaire'),
        ('accountant', 'Comptable'),
        ('supervisor', 'Surveillant'),
        ('director', 'Direction'),
        ('other', 'Autre'),
    )
    STATUS_CHOICES = (
        ('active', 'Actif'),
        ('inactive', 'Inactif'),
        ('on_leave', 'En congé'),
    )

    user = models.OneToOneField(
        'accounts.User',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='staff_profile',
    )
    staff_number = models.CharField(max_length=50)
    first_name = models.CharField(max_length=100)
    last_name = models.CharField(max_length=100)
    phone = models.CharField(max_length=20, blank=True)
    email = models.EmailField(blank=True)
    address = models.TextField(blank=True)
    qualification = models.CharField(max_length=150, blank=True)
    role = models.CharField(max_length=30, choices=ROLE_CHOICES, default='teacher')
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='active')
    hire_date = models.DateField(null=True, blank=True)
    subjects = models.ManyToManyField('academics.Subject', blank=True, related_name='teachers')

    class Meta:
        unique_together = ('school', 'staff_number')
        ordering = ['last_name', 'first_name']

    def __str__(self):
        return f'{self.first_name} {self.last_name}'


class StaffAssignment(TenantModel):
    staff = models.ForeignKey(StaffMember, on_delete=models.CASCADE, related_name='assignments')
    class_group = models.ForeignKey(
        'academics.ClassGroup',
        on_delete=models.CASCADE,
        related_name='staff_assignments',
        null=True,
        blank=True,
    )
    subject = models.ForeignKey(
        'academics.Subject',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='staff_assignments',
    )
    is_main_teacher = models.BooleanField(default=False)
    weekly_hours = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
    notes = models.CharField(max_length=255, blank=True)

    class Meta:
        ordering = ['-created_at']
