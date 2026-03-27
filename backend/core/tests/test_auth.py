import pytest
from rest_framework.test import APIClient
from rest_framework import status
from core.models import User
from django.urls import reverse

@pytest.fixture
def api_client():
    return APIClient()

@pytest.mark.django_db
class TestAuthentication:
    def test_token_obtain(self, api_client):
        User.objects.create_user(username='user', password='password123', role='admin')
        
        url = reverse('token_obtain_pair')
        response = api_client.post(url, {
            'username': 'user',
            'password': 'password123'
        })
        
        assert response.status_code == status.HTTP_200_OK
        assert 'access' in response.data
        assert 'refresh' in response.data
        assert response.data['user']['role'] == 'admin'

    def test_invalid_credentials(self, api_client):
        url = reverse('token_obtain_pair')
        response = api_client.post(url, {
            'username': 'wrong',
            'password': 'password'
        })
        assert response.status_code == status.HTTP_401_UNAUTHORIZED
