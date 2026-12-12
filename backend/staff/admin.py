from django.contrib import admin
from .models import StaffMember, StaffAssignment

@admin.register(StaffMember)
class StaffMemberAdmin(admin.ModelAdmin):
    list_display = ('staff_number', 'first_name', 'last_name', 'role', 'status', 'school')
    list_filter = ('role', 'status')
    search_fields = ('staff_number', 'first_name', 'last_name', 'phone')

@admin.register(StaffAssignment)
class StaffAssignmentAdmin(admin.ModelAdmin):
    list_display = ('staff', 'class_group', 'subject', 'is_main_teacher', 'school')
    list_filter = ('is_main_teacher',)
