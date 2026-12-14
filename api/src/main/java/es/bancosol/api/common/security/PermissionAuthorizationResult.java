package es.bancosol.api.common.security;

import org.springframework.security.authorization.AuthorizationResult;

public record PermissionAuthorizationResult(boolean granted, PermissionCode requiredPermission)
        implements AuthorizationResult {
    @Override
    public boolean isGranted() {
        return granted;
    }
}
