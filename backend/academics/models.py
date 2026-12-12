from django.db import models

from core.models import TenantModel
from schools.models import SchoolYear
from students.models import Student


class Level(TenantModel):
    name = models.CharField(max_length=100)
    code = models.CharField(max_length=20)


class ClassGroup(TenantModel):
    school_year = models.ForeignKey(SchoolYear, on_delete=models.PROTECT)
    level = models.ForeignKey(Level, on_delete=models.PROTECT)
    name = models.CharField(max_length=100)
    capacity = models.PositiveIntegerField(default=40)


class Subject(TenantModel):
    name = models.CharField(max_length=100)
    code = models.CharField(max_length=20)
    coefficient = models.DecimalField(max_digits=6, decimal_places=2, default=1)


class Enrollment(TenantModel):
    student = models.ForeignKey(Student, on_delete=models.CASCADE)
    class_group = models.ForeignKey(ClassGroup, on_delete=models.PROTECT)
    school_year = models.ForeignKey(SchoolYear, on_delete=models.PROTECT)
    status = models.CharField(
        max_length=20,
        choices=(('active', 'Active'), ('transferred', 'Transférée'), ('suspended', 'Suspendue')),
        default='active',
    )


class GradingPeriod(TenantModel):
    school_year = models.ForeignKey(SchoolYear, on_delete=models.PROTECT)
    name = models.CharField(max_length=100)
    order = models.PositiveSmallIntegerField(default=1)


class Evaluation(TenantModel):
    class_group = models.ForeignKey(ClassGroup, on_delete=models.PROTECT)
    subject = models.ForeignKey(Subject, on_delete=models.PROTECT)
    period = models.ForeignKey(GradingPeriod, on_delete=models.PROTECT)
    title = models.CharField(max_length=150)
    max_score = models.DecimalField(max_digits=5, decimal_places=2, default=20)
    weight = models.DecimalField(max_digits=5, decimal_places=2, default=1)


class Grade(TenantModel):
    evaluation = models.ForeignKey(Evaluation, on_delete=models.CASCADE)
    student = models.ForeignKey(Student, on_delete=models.CASCADE)
    score = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
    status = models.CharField(
        max_length=20,
        choices=(('present', 'Présent'), ('absent', 'Absent'), ('exempt', 'Dispensé'), ('missing', 'Non saisi')),
        default='missing',
    )

    class Meta:
        unique_together = ('school', 'evaluation', 'student')


class Attendance(TenantModel):
    student = models.ForeignKey(Student, on_delete=models.CASCADE)
    date = models.DateField()
    period = models.ForeignKey(GradingPeriod, on_delete=models.PROTECT, null=True, blank=True)
    reason = models.CharField(max_length=255, blank=True)
    is_justified = models.BooleanField(default=False)


class EnrollmentMovement(TenantModel):
    MOVEMENT_CHOICES = (
        ('registered', 'Inscription'),
        ('re_registered', 'Réinscription'),
        ('class_change', 'Changement de classe'),
        ('transfer', 'Transfert'),
        ('withdrawal', 'Radiation'),
        ('suspension', 'Suspension'),
        ('reinstatement', 'Réintégration'),
        ('archive', 'Archivage'),
    )
    student = models.ForeignKey(Student, on_delete=models.CASCADE)
    enrollment = models.ForeignKey(Enrollment, on_delete=models.PROTECT, null=True, blank=True)
    movement = models.CharField(max_length=30, choices=MOVEMENT_CHOICES)
    reason = models.TextField(blank=True)
    from_class = models.ForeignKey(
        ClassGroup,
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name='outgoing_movements',
    )
    to_class = models.ForeignKey(
        ClassGroup,
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name='incoming_movements',
    )
    performed_by = models.ForeignKey(
        'accounts.User',
        on_delete=models.PROTECT,
        related_name='student_movements',
    )
    performed_at = models.DateTimeField(auto_now_add=True)
