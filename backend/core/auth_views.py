from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework_simplejwt.views import TokenObtainPairView
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from django.contrib.auth import get_user_model

User = get_user_model()

class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    def validate(self, attrs):
        data = super().validate(attrs)
        data['user'] = {
            'username': self.user.username,
            'role': getattr(self.user, 'role', 'admin')
        }
        return data

class CustomTokenObtainPairView(TokenObtainPairView):
    serializer_class = CustomTokenObtainPairSerializer

class MeView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response({
            'username': request.user.username,
            'role': getattr(request.user, 'role', 'admin'),
        })

class GoogleLoginView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        # Auth URL returns a mock or configuration-driven URL
        return Response({'auth_url': 'https://accounts.google.com/o/oauth2/v2/auth'})

class GoogleCallbackView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        # In a real implementation, valid OAuth code and domain are checked before generating a JWT.
        # This serves as a basic placeholder to allow the backend to run.
        return Response({'error': 'sso_not_configured', 'detail': 'Google SSO is not fully configured in this environment.'})
