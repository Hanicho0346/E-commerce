from rest_framework.permissions import SAFE_METHODS, BasePermission


class IsDesigner(BasePermission):
    message = "Only designer accounts can do this."

    def has_permission(self, request, view):
        user = request.user
        return bool(user and user.is_authenticated and user.is_designer)


class IsStaffRole(BasePermission):
    message = "Only Threadline staff can do this."

    def has_permission(self, request, view):
        user = request.user
        return bool(user and user.is_authenticated and user.is_staff_role)


class IsOwnerDesignerOrReadOnly(BasePermission):
    """Read for everyone; writes only by the designer who owns the object."""

    def has_object_permission(self, request, view, obj):
        if request.method in SAFE_METHODS:
            return True
        return obj.designer_id == getattr(request.user, "id", None)
