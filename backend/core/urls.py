from django.urls import path
from .views import (
    ListKeysView, 
    KeyDetailView, 
    KeyDeleteView, 
    AuditLogListView,
    RedisEnvironmentsView,
    RedisStatsView
)
from .auth_views import CustomTokenObtainPairView, MeView, GoogleLoginView, GoogleCallbackView

urlpatterns = [
    # Auth
    path('auth/token/', CustomTokenObtainPairView.as_view(), name='token_obtain_pair'),
    path('auth/google/login/', GoogleLoginView.as_view(), name='google_login'),
    path('auth/google/callback/', GoogleCallbackView.as_view(), name='google_callback'),
    path('auth/me/', MeView.as_view(), name='me'),

    # Redis
    path('redis/environments/', RedisEnvironmentsView.as_view(), name='redis_environments'),
    path('redis/stats/', RedisStatsView.as_view(), name='redis_stats'),
    path('redis/keys/', ListKeysView.as_view(), name='redis_list_keys'),
    path('redis/key/<str:key>/', KeyDetailView.as_view(), name='redis_key_detail'),
    path('redis/key/<str:key>/delete/', KeyDeleteView.as_view(), name='redis_key_delete'),

    # Audit
    path('audit/', AuditLogListView.as_view(), name='audit_logs'),
]
