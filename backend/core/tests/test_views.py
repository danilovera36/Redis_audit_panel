import pytest
from unittest.mock import MagicMock, patch
from django.urls import reverse
from rest_framework.test import APIClient
from rest_framework import status
from core.models import User, AuditLog

@pytest.fixture
def api_client():
    return APIClient()

@pytest.fixture
def admin_user():
    return User.objects.create_user(username='admin', password='password', role='admin')

@pytest.fixture
def support_user():
    return User.objects.create_user(username='support', password='password', role='support_read')

@pytest.mark.django_db
class TestListKeysView:
    def test_list_keys_admin(self, api_client, admin_user):
        api_client.force_authenticate(user=admin_user)
        
        with patch('core.views.get_redis_client') as mock_get_redis:
            # Mock redis behavior
            mock_redis = MagicMock()
            mock_redis.scan.return_value = (0, ['key1', 'key2'])
            mock_get_redis.return_value = mock_redis
            
            url = reverse('redis_list_keys')
            response = api_client.get(url, {'pattern': '*'})
            
            assert response.status_code == status.HTTP_200_OK
            assert response.data['keys'] == ['key1', 'key2']
            # Verify Audit Log created
            assert AuditLog.objects.count() == 1
            assert AuditLog.objects.first().action == 'LIST_KEYS'

    def test_list_keys_unauthenticated(self, api_client):
        url = reverse('redis_list_keys')
        response = api_client.get(url)
        assert response.status_code == status.HTTP_401_UNAUTHORIZED

@pytest.mark.django_db
class TestKeyDetailView:
    def test_get_key_detail(self, api_client, admin_user):
        api_client.force_authenticate(user=admin_user)
        
        with patch('core.views.get_redis_client') as mock_get_redis:
            mock_redis = MagicMock()
            mock_redis.type.return_value = 'string'
            mock_redis.get.return_value = 'some_value'
            mock_redis.ttl.return_value = 3600
            mock_redis.strlen.return_value = 10
            mock_get_redis.return_value = mock_redis
            
            url = reverse('redis_key_detail', kwargs={'key': 'test_key'})
            response = api_client.get(url)
            
            assert response.status_code == status.HTTP_200_OK
            assert response.data['value'] == 'some_value'
            assert response.data['ttl'] == 3600

@pytest.mark.django_db
class TestKeyDeleteView:
    def test_delete_key_admin(self, api_client, admin_user):
        api_client.force_authenticate(user=admin_user)
        
        with patch('core.views.get_redis_client') as mock_get_redis:
            mock_redis = MagicMock()
            mock_redis.delete.return_value = 1
            mock_get_redis.return_value = mock_redis
            
            url = reverse('redis_key_delete', kwargs={'key': 'test_key'})
            response = api_client.delete(url)
            
            assert response.status_code == status.HTTP_200_OK
            assert response.data['deleted'] is True
            assert AuditLog.objects.filter(action='DELETE_KEY').exists()
