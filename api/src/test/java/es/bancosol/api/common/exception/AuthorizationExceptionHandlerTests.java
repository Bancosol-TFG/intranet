package es.bancosol.api.common.exception;

import java.util.List;
import es.bancosol.api.common.security.PermissionAuthorizationResult;
import es.bancosol.api.common.security.PermissionCode;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.authorization.AuthorizationDecision;
import org.springframework.security.authorization.AuthorizationDeniedException;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class AuthorizationExceptionHandlerTests {
    private final AuthorizationExceptionHandler handler = new AuthorizationExceptionHandler();

    @AfterEach
    void clearSecurityContext() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void returnsProblemDetailWithRequiredPermissionForAuthenticatedUser() {
        SecurityContextHolder.getContext().setAuthentication(
                UsernamePasswordAuthenticationToken.authenticated("user", "unused", List.of()));
        AuthorizationDeniedException exception = new AuthorizationDeniedException(
                "Access Denied",
                new PermissionAuthorizationResult(false, PermissionCode.CAMPAIGN_TYPE_CREATE));

        ProblemDetail problem = handler.handleAuthorizationDenied(exception);

        assertThat(problem.getStatus()).isEqualTo(HttpStatus.FORBIDDEN.value());
        assertThat(problem.getProperties())
                .containsEntry(AuthorizationExceptionHandler.CODE_PROPERTY,
                        AuthorizationExceptionHandler.MISSING_PERMISSION_CODE)
                .containsEntry(AuthorizationExceptionHandler.REQUIRED_PERMISSION_PROPERTY,
                        PermissionCode.CAMPAIGN_TYPE_CREATE.name());
    }

    @Test
    void returnsGenericAccessDeniedProblemWhenResultHasNoPermissionCode() {
        SecurityContextHolder.getContext().setAuthentication(
                UsernamePasswordAuthenticationToken.authenticated("user", "unused", List.of()));
        AuthorizationDeniedException exception = new AuthorizationDeniedException(
                "Access Denied",
                new AuthorizationDecision(false));

        ProblemDetail problem = handler.handleAuthorizationDenied(exception);

        assertThat(problem.getStatus()).isEqualTo(HttpStatus.FORBIDDEN.value());
        assertThat(problem.getProperties())
                .containsEntry(AuthorizationExceptionHandler.CODE_PROPERTY,
                        AuthorizationExceptionHandler.ACCESS_DENIED_CODE)
                .doesNotContainKey(AuthorizationExceptionHandler.REQUIRED_PERMISSION_PROPERTY);
    }

    @Test
    void rethrowsWhenAuthenticationIsAnonymous() {
        SecurityContextHolder.getContext().setAuthentication(
                new AnonymousAuthenticationToken("key", "anonymous",
                        List.of(new SimpleGrantedAuthority("ROLE_ANONYMOUS"))));
        AuthorizationDeniedException exception = new AuthorizationDeniedException(
                "Access Denied",
                new PermissionAuthorizationResult(false, PermissionCode.ZONE_LIST));

        assertThatThrownBy(() -> handler.handleAuthorizationDenied(exception))
                .isSameAs(exception);
    }
}
