package es.bancosol.api.common.exception;

import es.bancosol.api.common.security.PermissionAuthorizationResult;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.security.authentication.AuthenticationTrustResolver;
import org.springframework.security.authentication.AuthenticationTrustResolverImpl;
import org.springframework.security.authorization.AuthorizationDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

@RestControllerAdvice
public class AuthorizationExceptionHandler {
    public static final String CODE_PROPERTY = "code";
    public static final String REQUIRED_PERMISSION_PROPERTY = "requiredPermission";
    public static final String MISSING_PERMISSION_CODE = "MISSING_PERMISSION";
    public static final String ACCESS_DENIED_CODE = "ACCESS_DENIED";

    private static final String MISSING_PERMISSION_DETAIL_PREFIX = "Missing required permission: ";
    private static final String ACCESS_DENIED_DETAIL = "Access denied.";

    private final AuthenticationTrustResolver trustResolver = new AuthenticationTrustResolverImpl();

    @ExceptionHandler(AuthorizationDeniedException.class)
    public ProblemDetail handleAuthorizationDenied(AuthorizationDeniedException exception) {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (!trustResolver.isAuthenticated(authentication)) {
            throw exception;
        }
        if (exception.getAuthorizationResult() instanceof PermissionAuthorizationResult permissionResult
                && permissionResult.requiredPermission() != null) {
            String permissionName = permissionResult.requiredPermission().name();
            return forbiddenProblem(MISSING_PERMISSION_DETAIL_PREFIX + permissionName + ".",
                    MISSING_PERMISSION_CODE, permissionName);
        }
        return forbiddenProblem(ACCESS_DENIED_DETAIL, ACCESS_DENIED_CODE, null);
    }

    public static ProblemDetail forbiddenProblem(String detail, String code, String requiredPermission) {
        ProblemDetail problemDetail = ProblemDetail.forStatusAndDetail(HttpStatus.FORBIDDEN, detail);
        problemDetail.setProperty(CODE_PROPERTY, code);
        if (requiredPermission != null) {
            problemDetail.setProperty(REQUIRED_PERMISSION_PROPERTY, requiredPermission);
        }
        return problemDetail;
    }
}
