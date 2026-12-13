package es.bancosol.api.roles;

import java.util.UUID;
import es.bancosol.api.roles.entity.Role;
import es.bancosol.api.roles.repository.RoleRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasItem;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class RoleSummaryIntegrationTests {
    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private RoleRepository roleRepository;

    @Test
    void listsDescriptionsAndCountsOnlyActiveUsersAndMemberships() throws Exception {
        String roleName = "AAA_SUMMARY_" + UUID.randomUUID();
        Role role = roleRepository.saveAndFlush(new Role(roleName, "Descripción del resumen"));
        int firstUserId = createUser("summary-active-one");
        int secondUserId = createUser("summary-active-two");
        int deletedUserId = createUser("summary-deleted-user");
        int deletedMembershipUserId = createUser("summary-deleted-membership");
        addMembership(firstUserId, role.getId());
        addMembership(secondUserId, role.getId());
        addMembership(deletedUserId, role.getId());
        addMembership(deletedMembershipUserId, role.getId());
        jdbcTemplate.update("UPDATE users SET deleted_at = NOW() WHERE id = ?", deletedUserId);
        jdbcTemplate.update("UPDATE user_roles SET deleted_at = NOW() WHERE user_id = ? AND role_id = ?",
                deletedMembershipUserId, role.getId());

        mockMvc.perform(get("/roles")
                        .with(user("role-reader").authorities(() -> "ROLE_LIST"))
                        .param("sort", "name,asc")
                        .param("size", "100"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[?(@.name == '%s')].description", roleName)
                        .value(hasItem("Descripción del resumen")))
                .andExpect(jsonPath("$.content[?(@.name == '%s')].userCount", roleName).value(hasItem(2)));
    }

    @Test
    void createsRoleWithDescriptionAndWithoutImplicitPermissions() throws Exception {
        String roleName = "ROLE_SUMMARY_CREATE_" + UUID.randomUUID();
        String description = "Descripción solicitada";

        mockMvc.perform(post("/roles")
                        .with(user("role-creator").authorities(() -> "ROLE_CREATE"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"" + roleName + "\",\"description\":\"" + description + "\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.name").value(roleName))
                .andExpect(jsonPath("$.description").value(description))
                .andExpect(jsonPath("$.userCount").value(0));

        Role createdRole = roleRepository.findByNameAndDeletedAtIsNull(roleName).orElseThrow();
        Integer permissionCount = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM role_permissions WHERE role_id = ? AND deleted_at IS NULL",
                Integer.class, createdRole.getId());
        assertThat(permissionCount).isZero();
    }

    private int createUser(String emailPrefix) {
        return jdbcTemplate.queryForObject(
                "INSERT INTO users (first_name, email, password) VALUES (?, ?, ?) RETURNING id",
                Integer.class, "Summary", emailPrefix + "-" + UUID.randomUUID() + "@example.test", "password");
    }

    private void addMembership(int userId, int roleId) {
        jdbcTemplate.update("INSERT INTO user_roles (user_id, role_id) VALUES (?, ?)", userId, roleId);
    }
}
