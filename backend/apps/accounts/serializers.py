from django.contrib.auth import password_validation
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from .models import DesignerProfile, User


class DesignerProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = DesignerProfile
        fields = ["display_name", "slug", "bio", "location"]
        read_only_fields = ["slug"]


class UserSerializer(serializers.ModelSerializer):
    designer_profile = DesignerProfileSerializer(read_only=True)

    class Meta:
        model = User
        fields = ["id", "email", "full_name", "role", "designer_profile", "date_joined"]
        read_only_fields = ["id", "email", "role", "date_joined"]


class RegisterSerializer(serializers.ModelSerializer):
    """Sign up as a customer or a designer. Staff accounts are never self-service."""

    password = serializers.CharField(write_only=True, min_length=8, style={"input_type": "password"})
    role = serializers.ChoiceField(choices=[User.Role.CUSTOMER, User.Role.DESIGNER], default=User.Role.CUSTOMER)
    display_name = serializers.CharField(max_length=80, required=False, allow_blank=True)

    class Meta:
        model = User
        fields = ["email", "full_name", "password", "role", "display_name"]

    def validate_email(self, value: str) -> str:
        value = value.strip().lower()
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return value

    def validate(self, attrs):
        user = User(email=attrs["email"], full_name=attrs.get("full_name", ""))
        try:
            password_validation.validate_password(attrs["password"], user)
        except DjangoValidationError as exc:
            raise serializers.ValidationError({"password": list(exc.messages)}) from exc
        if attrs.get("role") == User.Role.DESIGNER:
            name = (attrs.get("display_name") or "").strip()
            if not name:
                raise serializers.ValidationError({"display_name": "Designers need a public display name."})
            if DesignerProfile.objects.filter(display_name__iexact=name).exists():
                raise serializers.ValidationError({"display_name": "This display name is taken."})
            attrs["display_name"] = name
        return attrs

    @transaction.atomic
    def create(self, validated_data):
        display_name = validated_data.pop("display_name", "")
        user = User.objects.create_user(**validated_data)
        if user.is_designer:
            DesignerProfile.objects.create(user=user, display_name=display_name)
        return user


class LoginSerializer(TokenObtainPairSerializer):
    """JWT pair plus the user payload so the client needs one round trip."""

    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        token["role"] = user.role
        return token

    def validate(self, attrs):
        data = super().validate(attrs)
        data["user"] = UserSerializer(self.user).data
        return data


class LogoutSerializer(serializers.Serializer):
    refresh = serializers.CharField()
