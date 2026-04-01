from django.urls import path

from .admin_views import (
    admin_audit_logs_view,
    admin_content_event_detail_view,
    admin_content_events_view,
    admin_content_news_detail_view,
    admin_content_news_view,
    admin_report_holds_view,
    admin_report_inventory_view,
    admin_report_overdues_view,
    admin_report_popular_titles_view,
)
from .views import (
    admin_user_borrow_block_view,
    admin_user_role_update_view,
    admin_users_list_view,
)

urlpatterns = [
    path("users/", admin_users_list_view),
    path("users/<int:user_id>/role/", admin_user_role_update_view),
    path("users/<int:user_id>/borrow-block/", admin_user_borrow_block_view),
    path("content/events/", admin_content_events_view),
    path("content/events/<str:event_id>/", admin_content_event_detail_view),
    path("content/news/", admin_content_news_view),
    path("content/news/<str:news_id>/", admin_content_news_detail_view),
    path("reports/overdues/", admin_report_overdues_view),
    path("reports/holds/", admin_report_holds_view),
    path("reports/popular-titles/", admin_report_popular_titles_view),
    path("reports/inventory/", admin_report_inventory_view),
    path("audit-logs/", admin_audit_logs_view),
]
