package es.bancosol.api.roles;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.web.servlet.MockMvc;

import com.jayway.jsonpath.JsonPath;

import es.bancosol.api.auth.service.PermissionChangeTracker;
import es.bancosol.api.auth.service.PostgresRefreshTokenStore;
import es.bancosol.api.roles.entity.Permission;
import es.bancosol.api.roles.entity.Role;
import es.bancosol.api.roles.entity.RolePermission;
import es.bancosol.api.roles.repository.PermissionRepository;
import es.bancosol.api.roles.repository.RolePermissionRepository;
import es.bancosol.api.roles.repository.RoleRepository;
import es.bancosol.api.users.entity.User;
import es.bancosol.api.users.repository.UserRepository;
import jakarta.servlet.http.Cookie;

@SpringBootTest
@AutoConfigureMockMvc
class RolePermissionBatchIntegrationTests {
    private static final String PASSWORD = "contrasena-valida";
    private static final String UPDATE_PERMISSION = "ROLE_PERMISSION_UPDATE";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private RoleRepository roleRepository;

    @Autowired
    private PermissionRepository permissionRepository;

    @Autowired
    private RolePermissionRepository rolePermissionRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private StringRedisTemplate redisTemplate;

    @MockitoSpyBean
    private PostgresRefreshTokenStore refreshTokenStore;

    @MockitoSpyBean
    private PermissionChangeTracker permissionChangeTracker;

    @BeforeEach
    void clearPermissionChange() {
        redisTemplate.delete(PermissionChangeTracker.LAST_CHANGE_KEY);
        clearInvocations(refreshTokenStore, permissionChangeTracker);
    }

    @AfterEach
    void removePermissionChange() {
        redisTemplate.delete(PermissionChangeTracker.LAST_CHANGE_KEY);
    }

    @Test
    void updatesSeveralRolesToTheirFinalPermissionSetsAndInvalidatesOnce() throws Exception {
        Role firstRole = createRole();
        Role secondRole = createRole();
        Permission zoneRead = findPermission("ZONE_READ");
        Permission zoneCreate = findPermission("ZONE_CREATE");
        RolePermission deletedAssignment = new RolePermission(firstRole, zoneCreate);
        deletedAssignment.setDeletedAt(Instant.now());
        rolePermissionRepository.saveAllAndFlush(List.of(
                new RolePermission(firstRole, zoneRead),
                new RolePermission(secondRole, zoneRead),
                deletedAssignment));

        mockMvc.perform(put("/roles/permissions")
                        .with(user("manager").authorities(() -> UPDATE_PERMISSION))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"roles":[
                                  {"roleId":%d,"permissionIds":[%d]},
                                  {"roleId":%d,"permissionIds":[]}
                                ]}
                                """.formatted(firstRole.getId(), zoneCreate.getId(), secondRole.getId())))
                .andExpect(status().isNoContent());

        assertActiveAssignment(firstRole, zoneRead, false);
        assertActiveAssignment(firstRole, zoneCreate, true);
        assertActiveAssignment(secondRole, zoneRead, false);
        assertThat(rolePermissionRepository
                .findByRole_IdAndPermission_IdAndDeletedAtIsNotNull(firstRole.getId(), zoneCreate.getId()))
                .isEmpty();
        verify(refreshTokenStore, times(1)).revokeAllActive(any());
        verify(permissionChangeTracker, times(1)).markChangedAfterCommit();
        assertThat(redisTemplate.opsForValue().get(PermissionChangeTracker.LAST_CHANGE_KEY)).isNotNull();
    }

    @Test
    void doesNotApplyAnyChangeWhenOnePermissionIdentifierIsUnknown() throws Exception {
        Role firstRole = createRole();
        Role secondRole = createRole();
        Permission zoneRead = findPermission("ZONE_READ");
        Permission zoneCreate = findPermission("ZONE_CREATE");
        rolePermissionRepository.saveAndFlush(new RolePermission(firstRole, zoneRead));

        mockMvc.perform(put("/roles/permissions")
                        .with(user("manager").authorities(() -> UPDATE_PERMISSION))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"roles":[
                                  {"roleId":%d,"permissionIds":[%d]},
                                  {"roleId":%d,"permissionIds":[2147483647]}
                                ]}
                                """.formatted(firstRole.getId(), zoneCreate.getId(), secondRole.getId())))
                .andExpect(status().isNotFound());

        assertActiveAssignment(firstRole, zoneRead, true);
        assertActiveAssignment(firstRole, zoneCreate, false);
        assertThat(rolePermissionRepository
                .findByRole_IdAndPermission_IdAndDeletedAtIsNotNull(firstRole.getId(), zoneRead.getId()))
                .isEmpty();
        verify(refreshTokenStore, times(0)).revokeAllActive(any());
    }

    @Test
    void validatesBatchListsDuplicatesAndAdminProtection() throws Exception {
        Role role = createRole();
        Permission zoneRead = findPermission("ZONE_READ");
        Role adminRole = roleRepository.findByNameAndDeletedAtIsNull("Administrador").orElseThrow();
        var manager = user("manager").authorities(() -> UPDATE_PERMISSION, () -> "ROLE_PERMISSION_ASSIGN");

        putBatch(manager, "{\"roles\":null}").andExpect(status().isBadRequest());
        putBatch(manager, "{\"roles\":[null]}").andExpect(status().isBadRequest());
        putBatch(manager, """
                {"roles":[{"roleId":-1,"permissionIds":[]}]}
                """).andExpect(status().isBadRequest());
        putBatch(manager, """
                {"roles":[
                  {"roleId":%d,"permissionIds":[]},
                  {"roleId":%d,"permissionIds":[]}
                ]}
                """.formatted(role.getId(), role.getId())).andExpect(status().isBadRequest());
        putBatch(manager, """
                {"roles":[{"roleId":%d,"permissionIds":[%d,%d]}]}
                """.formatted(role.getId(), zoneRead.getId(), zoneRead.getId()))
                .andExpect(status().isBadRequest());
        putBatch(manager, """
                {"roles":[{"roleId":%d,"permissionIds":null}]}
                """.formatted(role.getId())).andExpect(status().isBadRequest());
        putBatch(manager, """
                {"roles":[{"roleId":%d,"permissionIds":[-1]}]}
                """.formatted(role.getId())).andExpect(status().isBadRequest());
        putBatch(manager, """
                {"roles":[{"roleId":%d,"permissionIds":[%d]}]}
                """.formatted(adminRole.getId(), zoneRead.getId())).andExpect(status().isBadRequest());

        mockMvc.perform(put("/roles/{roleId}/permissions/{permissionId}", adminRole.getId(), zoneRead.getId())
                        .with(manager))
                .andExpect(status().isBadRequest());

        putBatch(manager, "{\"roles\":[]}").andExpect(status().isNoContent());
        assertActiveAssignment(role, zoneRead, false);
        verify(refreshTokenStore, times(0)).revokeAllActive(any());
    }

    @Test
    void doesNotRevokeSessionsForAnUnchangedBatch() throws Exception {
        Role role = createRole();
        Permission zoneRead = findPermission("ZONE_READ");
        rolePermissionRepository.saveAndFlush(new RolePermission(role, zoneRead));
        MockHttpServletResponse login = login(createUser(true));

        mockMvc.perform(put("/roles/permissions")
                        .header(HttpHeaders.AUTHORIZATION, bearer(login))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"roles":[{"roleId":%d,"permissionIds":[%d]}]}
                                """.formatted(role.getId(), zoneRead.getId())))
                .andExpect(status().isNoContent());

        verify(refreshTokenStore, times(0)).revokeAllActive(any());
        verify(permissionChangeTracker, times(0)).markChangedAfterCommit();
        refresh(login.getCookie("refreshToken")).andExpect(status().isOk());
    }

    @Test
    void revokesRefreshTokensAcrossSessionsWhenBatchChangesPermissions() throws Exception {
        Role role = createRole();
        Permission zoneRead = findPermission("ZONE_READ");
        Permission zoneCreate = findPermission("ZONE_CREATE");
        rolePermissionRepository.saveAndFlush(new RolePermission(role, zoneRead));
        MockHttpServletResponse adminLogin = login(createUser(true));
        MockHttpServletResponse userLogin = login(createUser(false));

        mockMvc.perform(put("/roles/permissions")
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminLogin))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"roles":[{"roleId":%d,"permissionIds":[%d]}]}
                                """.formatted(role.getId(), zoneCreate.getId())))
                .andExpect(status().isNoContent());

        refresh(adminLogin.getCookie("refreshToken")).andExpect(status().isUnauthorized());
        refresh(userLogin.getCookie("refreshToken")).andExpect(status().isUnauthorized());
        verify(refreshTokenStore, times(1)).revokeAllActive(any());
        verify(permissionChangeTracker, times(1)).markChangedAfterCommit();
    }

    @Test
    void individualAssignmentEndpointAlsoRevokesAllRefreshSessions() throws Exception {
        Role role = createRole();
        Permission zoneRead = findPermission("ZONE_READ");
        MockHttpServletResponse adminLogin = login(createUser(true));
        MockHttpServletResponse userLogin = login(createUser(false));

        mockMvc.perform(put("/roles/{roleId}/permissions/{permissionId}", role.getId(), zoneRead.getId())
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminLogin)))
                .andExpect(status().isNoContent());

        refresh(adminLogin.getCookie("refreshToken")).andExpect(status().isUnauthorized());
        refresh(userLogin.getCookie("refreshToken")).andExpect(status().isUnauthorized());
        verify(refreshTokenStore, times(1)).revokeAllActive(any());
    }

    @Test
    void individualRevocationEndpointAlsoRevokesAllRefreshSessions() throws Exception {
        Role role = createRole();
        Permission zoneRead = findPermission("ZONE_READ");
        rolePermissionRepository.saveAndFlush(new RolePermission(role, zoneRead));
        MockHttpServletResponse adminLogin = login(createUser(true));
        MockHttpServletResponse userLogin = login(createUser(false));

        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                        .delete("/roles/{roleId}/permissions/{permissionId}", role.getId(), zoneRead.getId())
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminLogin)))
                .andExpect(status().isNoContent());

        refresh(adminLogin.getCookie("refreshToken")).andExpect(status().isUnauthorized());
        refresh(userLogin.getCookie("refreshToken")).andExpect(status().isUnauthorized());
        verify(refreshTokenStore, times(1)).revokeAllActive(any());
    }

    private org.springframework.test.web.servlet.ResultActions putBatch(
            org.springframework.test.web.servlet.request.RequestPostProcessor requestPostProcessor, String body)
            throws Exception {
        return mockMvc.perform(put("/roles/permissions")
                .with(requestPostProcessor)
                .contentType(MediaType.APPLICATION_JSON)
                .content(body));
    }

    private void assertActiveAssignment(Role role, Permission permission, boolean expectedActive) {
        assertThat(rolePermissionRepository.findByRole_IdAndPermission_IdAndDeletedAtIsNull(
                role.getId(), permission.getId()).isPresent()).isEqualTo(expectedActive);
    }

    private Role createRole() {
        return roleRepository.saveAndFlush(new Role("BATCH_TEST_" + UUID.randomUUID()));
    }

    private Permission findPermission(String name) {
        return permissionRepository.findByName(name).orElseThrow();
    }

    private String createUser(boolean admin) {
        String email = UUID.randomUUID() + "@example.com";
        User user = new User("Test", null, null, email, passwordEncoder.encode(PASSWORD));
        user.setMustChangePassword(false);
        User savedUser = userRepository.saveAndFlush(user);
        if (admin) {
            jdbcTemplate.update("""
                    INSERT INTO user_roles (user_id, role_id)
                    SELECT ?, id FROM roles WHERE name = 'Administrador' AND deleted_at IS NULL
                    """, savedUser.getId());
        }
        return email;
    }

    private MockHttpServletResponse login(String email) throws Exception {
        return mockMvc.perform(post("/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"%s","password":"%s","client":"WEB"}
                                """.formatted(email, PASSWORD)))
                .andExpect(status().isOk())
                .andReturn()
                .getResponse();
    }

    private org.springframework.test.web.servlet.ResultActions refresh(Cookie cookie) throws Exception {
        return mockMvc.perform(post("/auth/refresh").cookie(cookie));
    }

    private String bearer(MockHttpServletResponse response) throws Exception {
        return "Bearer " + JsonPath.read(response.getContentAsString(), "$.accessToken");
    }
}
