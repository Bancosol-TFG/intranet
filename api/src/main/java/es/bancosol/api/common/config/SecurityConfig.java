package es.bancosol.api.common.config;

import java.net.URI;
import java.nio.charset.StandardCharsets;
import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;
import com.nimbusds.jose.jwk.source.ImmutableSecret;
import es.bancosol.api.auth.service.AccessTokenService;
import es.bancosol.api.auth.service.PermissionChangeTracker;
import es.bancosol.api.common.exception.AuthorizationExceptionHandler;
import es.bancosol.api.common.security.PublicEndpointRequestMatcher;
import jakarta.servlet.DispatcherType;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import org.springframework.security.authentication.AuthenticationTrustResolver;
import org.springframework.security.authentication.AuthenticationTrustResolverImpl;
import org.springframework.security.authorization.AuthorizationDecision;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.core.DelegatingOAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.OAuth2ErrorCodes;
import org.springframework.security.oauth2.core.OAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2TokenValidatorResult;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtValidators;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.security.oauth2.server.resource.authentication.JwtGrantedAuthoritiesConverter;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.access.AccessDeniedHandler;
import tools.jackson.databind.ObjectMapper;

@Configuration
public class SecurityConfig {
    private static final String HMAC_ALGORITHM = "HmacSHA256";
    private static final String[] API_DOCUMENTATION_PATHS = {"/v3/api-docs/**", "/swagger-ui/**"};
    private static final String ACCESS_DENIED_DETAIL = "Access denied.";

    private final AuthenticationTrustResolver trustResolver = new AuthenticationTrustResolverImpl();

    @Bean
    SecurityFilterChain securityFilterChain(HttpSecurity http,
                                            PublicEndpointRequestMatcher publicEndpointRequestMatcher,
                                            ObjectMapper objectMapper) throws Exception {
        return http.cors(Customizer.withDefaults())
                .csrf(AbstractHttpConfigurer::disable)
                .httpBasic(AbstractHttpConfigurer::disable)
                .formLogin(AbstractHttpConfigurer::disable)
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .oauth2ResourceServer(server -> server.jwt(jwt -> jwt.jwtAuthenticationConverter(authenticationConverter())))
                .exceptionHandling(exceptions -> exceptions.accessDeniedHandler(accessDeniedHandler(objectMapper)))
                .authorizeHttpRequests(requests -> requests
                        .dispatcherTypeMatchers(DispatcherType.ERROR).permitAll()
                        .requestMatchers(API_DOCUMENTATION_PATHS).permitAll()
                        .requestMatchers(publicEndpointRequestMatcher).permitAll()
                        .requestMatchers("/auth/**").authenticated()
                        .anyRequest().access((authentication, context) ->
                                new AuthorizationDecision(isReady(authentication.get()))))
                .build();
    }

    @Bean
    JwtDecoder jwtDecoder(SecretKey jwtKey, PermissionChangeTracker permissionChangeTracker) {
        NimbusJwtDecoder decoder = NimbusJwtDecoder.withSecretKey(jwtKey).macAlgorithm(MacAlgorithm.HS256).build();
        decoder.setJwtValidator(new DelegatingOAuth2TokenValidator<>(JwtValidators.createDefault(),
                currentPermissionsValidator(permissionChangeTracker)));
        return decoder;
    }

    @Bean
    JwtEncoder jwtEncoder(SecretKey jwtKey) {
        return new NimbusJwtEncoder(new ImmutableSecret<>(jwtKey));
    }

    @Bean
    SecretKey jwtKey(@Value("${auth.jwt-secret}") String jwtSecret) {
        return new SecretKeySpec(jwtSecret.getBytes(StandardCharsets.UTF_8), HMAC_ALGORITHM);
    }

    @Bean
    PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    private OAuth2TokenValidator<Jwt> currentPermissionsValidator(PermissionChangeTracker permissionChangeTracker) {
        return jwt -> permissionChangeTracker.isStale(jwt.getIssuedAt())
                ? OAuth2TokenValidatorResult.failure(new OAuth2Error(OAuth2ErrorCodes.INVALID_TOKEN))
                : OAuth2TokenValidatorResult.success();
    }

    private JwtAuthenticationConverter authenticationConverter() {
        JwtGrantedAuthoritiesConverter authoritiesConverter = new JwtGrantedAuthoritiesConverter();
        authoritiesConverter.setAuthoritiesClaimName(AccessTokenService.PERMISSIONS_CLAIM);
        authoritiesConverter.setAuthorityPrefix("");
        JwtAuthenticationConverter converter = new JwtAuthenticationConverter();
        converter.setJwtGrantedAuthoritiesConverter(authoritiesConverter);
        return converter;
    }

    private AccessDeniedHandler accessDeniedHandler(ObjectMapper objectMapper) {
        return (request, response, accessDeniedException) -> {
            ProblemDetail problemDetail = AuthorizationExceptionHandler.forbiddenProblem(
                    ACCESS_DENIED_DETAIL, AuthorizationExceptionHandler.ACCESS_DENIED_CODE, null);
            problemDetail.setInstance(URI.create(request.getRequestURI()));
            response.setStatus(HttpStatus.FORBIDDEN.value());
            response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
            objectMapper.writeValue(response.getOutputStream(), problemDetail);
        };
    }

    private boolean isReady(Authentication authentication) {
        if (!trustResolver.isAuthenticated(authentication)) return false;
        return !(authentication instanceof JwtAuthenticationToken jwtAuthentication)
                || !Boolean.TRUE.equals(jwtAuthentication.getToken().getClaimAsBoolean(AccessTokenService.MUST_CHANGE_PASSWORD_CLAIM));
    }
}
