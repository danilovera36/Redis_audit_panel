from rest_framework.permissions import BasePermission


class IsRoleAllowed(BasePermission):
    """
    Permission that validates if the user has one of the expected roles.
    The view must define:
        allowed_roles = ['admin', 'support_write', ...]
    """
    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False

        allowed_roles = getattr(view, 'allowed_roles', None)
        if not allowed_roles:
            return True

        return request.user.role in allowed_roles
