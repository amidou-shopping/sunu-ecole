from rest_framework_simplejwt.authentication import JWTAuthentication

from .tenancy import set_current_school


class TenantJWTAuthentication(JWTAuthentication):
    def authenticate(self, request):
        header = self.get_header(request)
        if header is None:
            return None

        raw_token = self.get_raw_token(header)
        if raw_token is None:
            return None

        validated_token = self.get_validated_token(raw_token)
        set_current_school(validated_token.get('school_id'))
        return self.get_user(validated_token), validated_token
