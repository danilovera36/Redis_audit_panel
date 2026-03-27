from django.contrib.auth.models import AbstractUser
from django.db import models


class User(AbstractUser):
    ROLES = [
        ('admin', 'Admin'),
        ('support_readonly', 'Support Read-Only'),
        ('support_write', 'Support Write'),
    ]
    role = models.CharField(max_length=20, choices=ROLES, default='support_readonly')

    class Meta:
        db_table = 'users'

    def __str__(self):
        return f"{self.username} ({self.role})"


class AuditLog(models.Model):
    ACTIONS = [
        ('LIST_KEYS', 'List Keys'),
        ('VIEW_KEY', 'View Key'),
        ('EDIT_KEY', 'Edit Key'),
        ('DELETE_KEY', 'Delete Key'),
        ('MANAGE_USER', 'Manage User'),
    ]

    user = models.ForeignKey(User, on_delete=models.CASCADE)
    action = models.CharField(max_length=50, choices=ACTIONS)
    key_pattern = models.TextField(blank=True, null=True)
    key_exact = models.TextField(blank=True, null=True)
    metadata = models.JSONField(blank=True, null=True)
    ip_address = models.GenericIPAddressField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'audit_logs'
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['user', 'created_at']),
            models.Index(fields=['action', 'created_at']),
        ]

    def __str__(self):
        return f"{self.user.username} - {self.action} - {self.created_at}"
