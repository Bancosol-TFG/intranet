package es.bancosol.api.roles;

import java.util.List;
import java.util.UUID;
import java.util.stream.Stream;
import es.bancosol.api.auth.service.PermissionChangeTracker;
import es.bancosol.api.roles.dto.CatalogPermissionReference;
import es.bancosol.api.roles.dto.CatalogRole;
import es.bancosol.api.roles.entity.Permission;
import es.bancosol.api.roles.entity.Role;
import es.bancosol.api.roles.entity.RolePermission;
import es.bancosol.api.roles.repository.PermissionRepository;
import es.bancosol.api.roles.repository.RolePermissionRepository;
import es.bancosol.api.roles.repository.RoleRepository;
import es.bancosol.api.roles.service.RolePermissionCatalogLoader;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.transaction.annotation.Transactional;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class RoleManagementAuthorizationTests {
    private static final String TEST_ROLE_DESCRIPTION = "Authorization test role";
    private static final List<AuthorizationEndpoint> AUTHORIZATION_ENDPOINTS = List.of(
            new AuthorizationEndpoint(HttpMethod.GET, "/roles", "ROLE_LIST", 200, false),
            new AuthorizationEndpoint(HttpMethod.POST, "/roles", "ROLE_CREATE", 201, false),
            new AuthorizationEndpoint(HttpMethod.GET, "/permissions", "PERMISSION_LIST", 200, false),
            new AuthorizationEndpoint(HttpMethod.GET, "/roles/%d/permissions", "ROLE_PERMISSION_LIST", 200, false),
            new AuthorizationEndpoint(
                    HttpMethod.PUT, "/roles/%d/permissions/%d", "ROLE_PERMISSION_ASSIGN", 204, false),
            new AuthorizationEndpoint(
                    HttpMethod.DELETE, "/roles/%d/permissions/%d", "ROLE_PERMISSION_REVOKE", 204, true));

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private RoleRepository roleRepository;

    @Autowired
    private PermissionRepository permissionRepository;

    @Autowired
    private RolePermissionRepository rolePermissionRepository;

    @MockitoBean
    private PermissionChangeTracker permissionChangeTracker;

    @ParameterizedTest(name = "{0}, role {1}: HTTP {4}")
    @MethodSource("authorizationCases")
    void enforcesCatalogPermissionsForEveryRoleAndAnonymousRequests(
            AuthorizationEndpoint endpoint,
            String roleName,
            List<String> authorities,
            boolean authenticated,
            int expectedStatus) throws Exception {
        Role targetRole = roleRepository.saveAndFlush(new Role(uniqueName(), TEST_ROLE_DESCRIPTION));
        Permission permission = permissionRepository.findByName(endpoint.permissionName()).orElseThrow();
        String path = endpoint.path().formatted(targetRole.getId(), permission.getId());

        if (endpoint.prepareAssignmentForRevocation()) {
            rolePermissionRepository.saveAndFlush(new RolePermission(targetRole, permission));
        }

        MockHttpServletRequestBuilder requestBuilder = request(endpoint.method(), path);
        if (endpoint.method() == HttpMethod.POST) {
            requestBuilder.contentType(MediaType.APPLICATION_JSON)
                    .content(roleBody(uniqueName()));
        }
        if (authenticated) {
            requestBuilder.with(user(roleName).authorities(authorities.stream()
                    .map(SimpleGrantedAuthority::new)
                    .toList()));
        }

        mockMvc.perform(requestBuilder).andExpect(status().is(expectedStatus));
    }

    private static Stream<Arguments> authorizationCases() {
        var catalog = new RolePermissionCatalogLoader().load();
        return AUTHORIZATION_ENDPOINTS.stream().flatMap(endpoint -> Stream.concat(
                Stream.of(Arguments.of(endpoint, "anonymous", List.of(), false, 401)),
                catalog.roles().stream().map(role -> accessCase(endpoint, role))));
    }

    private static Arguments accessCase(AuthorizationEndpoint endpoint, CatalogRole role) {
        List<String> authorities = role.permissions().stream()
                .map(CatalogPermissionReference::name)
                .toList();
        int expectedStatus = authorities.contains(endpoint.permissionName())
                ? endpoint.allowedStatus()
                : 403;
        return Arguments.of(endpoint, role.name(), authorities, true, expectedStatus);
    }

    private static String uniqueName() {
        return "authorization-test-" + UUID.randomUUID();
    }

    private static String roleBody(String name) {
        return "{\"name\":\"" + name + "\",\"description\":\"" + TEST_ROLE_DESCRIPTION + "\"}";
    }

    private record AuthorizationEndpoint(
            HttpMethod method,
            String path,
            String permissionName,
            int allowedStatus,
            boolean prepareAssignmentForRevocation) {
    }
}
