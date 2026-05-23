"""Root URL config."""
from django.contrib import admin
from django.urls import include, path

from core.views import monitoring_view

urlpatterns = [
    path("admin/monitoring/", monitoring_view, name="monitoring-admin"),
    path("admin/", admin.site.urls),
    path("api/", include("core.urls")),
]
