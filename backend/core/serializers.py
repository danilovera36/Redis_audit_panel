from rest_framework import serializers
from .models import User, AuditLog


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ['id', 'username', 'email', 'role', 'is_active']


class AuditLogSerializer(serializers.ModelSerializer):
    user = serializers.CharField(source='user.username')

    class Meta:
        model = AuditLog
        fields = [
            'id', 'user', 'action', 'key_pattern', 'key_exact',
            'metadata', 'ip_address', 'created_at',
        ]
