from django.db import models

from core.models import TenantModel


class Guardian(TenantModel):
    first_name = models.CharField(max_length=100)
    last_name = models.CharField(max_length=100)
    phone = models.CharField(max_length=20)
    email = models.EmailField(blank=True)
    address = models.TextField(blank=True)

    def __str__(self):
        return f'{self.first_name} {self.last_name}'


class Student(TenantModel):
    registration_number = models.CharField(max_length=50)
    first_name = models.CharField(max_length=100)
    last_name = models.CharField(max_length=100)
    birth_date = models.DateField(null=True, blank=True)
    birth_place = models.CharField(max_length=100, blank=True)
    photo = models.ImageField(upload_to='students/photos/', blank=True)
    guardians = models.ManyToManyField(Guardian, through='StudentGuardian', blank=True)

    class Meta:
        unique_together = ('school', 'registration_number')
        ordering = ['last_name', 'first_name']

    def __str__(self):
        return f'{self.first_name} {self.last_name}'


class StudentGuardian(TenantModel):
    student = models.ForeignKey(Student, on_delete=models.CASCADE)
    guardian = models.ForeignKey(Guardian, on_delete=models.PROTECT)
    relationship = models.CharField(max_length=50)
    is_primary = models.BooleanField(default=False)
