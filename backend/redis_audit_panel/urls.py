from django.contrib import admin
from django.urls import path, include, re_path
from django.views.generic import TemplateView

from core.auth_views import GoogleCallbackView

urlpatterns = [
    path('admin/', admin.site.urls),
    # Specific Google callback (to match admin config)
    path('auth/social/accounts/google/login/callback/', GoogleCallbackView.as_view(), name='google_callback_root'),
    path('api/', include('core.urls')),
    # Catch-all for the frontend
    re_path(r'^.*$', TemplateView.as_view(template_name='index.html')),
]
