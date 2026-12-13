package es.bancosol.api.roles;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.DefaultApplicationArguments;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;

import es.bancosol.api.roles.dto.CatalogPermission;
import es.bancosol.api.roles.dto.CatalogRole;
import es.bancosol.api.roles.dto.CatalogSource;
import es.bancosol.api.roles.dto.RolePermissionCatalog;
import es.bancosol.api.roles.service.CatalogValidationException;
import es.bancosol.api.roles.service.PermissionCatalogSynchronizer;
import es.bancosol.api.roles.service.RolePermissionCatalogLoader;
import es.bancosol.api.roles.service.RolePermissionCatalogValidator;

@SpringBootTest(properties = "roles-and-permission-sync=FORCE")
@Transactional
class RoleDescriptionCatalogTests {
    private static final String ADMIN_DESCRIPTION =
            "Máximo responsable, responsable de campaña y administrador del sistema. Ve y modifica todo.";
    private static final String COORDINATOR_DESCRIPTION =
            "Coordina las zonas que tiene asignadas en cada campaña y gestiona los voluntarios de Bancosol.";
    private static final String COLLABORATOR_MANAGER_DESCRIPTION =
            "Gestiona los voluntarios y grupos de su entidad y los asigna en sus tiendas.";
    private static final String STORE_MANAGER_DESCRIPTION =
            "Líder de un grupo de su entidad: asigna personas en los turnos que le delegan y registra incidencias.";

    @Autowired
    private PermissionCatalogSynchronizer permissionCatalogSynchronizer;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Test
    void loadsApprovedRoleDescriptionsAndLeavesVolunteerDescriptionUndefined() {
        RolePermissionCatalog catalog = new RolePermissionCatalogLoader().load();

        assertThat(catalog.roles())
                .extracting("name", "description")
                .containsExactly(
                        org.assertj.core.groups.Tuple.tuple("Administrador", ADMIN_DESCRIPTION),
                        org.assertj.core.groups.Tuple.tuple("COLLABORATOR-MANAGER", COLLABORATOR_MANAGER_DESCRIPTION),
                        org.assertj.core.groups.Tuple.tuple("Coordinador", COORDINATOR_DESCRIPTION),
                        org.assertj.core.groups.Tuple.tuple("GROUP-LEADER", STORE_MANAGER_DESCRIPTION),
                        org.assertj.core.groups.Tuple.tuple("Voluntario", null));
    }

    @Test
    void forceSynchronizesDeclaredDescriptionsAndPreservesVolunteerDescription() {
        String volunteerDescription = "Descripción personalizada";
        jdbcTemplate.update("UPDATE roles SET description = ? WHERE name = 'Voluntario' AND deleted_at IS NULL",
                volunteerDescription);
        permissionCatalogSynchronizer.run(new DefaultApplicationArguments(new String[0]));

        assertThat(roleDescription("Administrador")).isEqualTo(ADMIN_DESCRIPTION);
        assertThat(roleDescription("Coordinador")).isEqualTo(COORDINATOR_DESCRIPTION);
        assertThat(roleDescription("COLLABORATOR-MANAGER")).isEqualTo(COLLABORATOR_MANAGER_DESCRIPTION);
        assertThat(roleDescription("GROUP-LEADER")).isEqualTo(STORE_MANAGER_DESCRIPTION);
        assertThat(roleDescription("Voluntario")).isEqualTo(volunteerDescription);
    }

    @Test
    void rejectsBlankOptionalRoleDescriptionInCatalog() {
        CatalogSource source = new CatalogSource("roles/test.yaml", 2, "description");
        CatalogPermission permission = new CatalogPermission(
                "ZONE_READ", "Consultar zona", source, source);
        CatalogRole role = new CatalogRole("TEST_ROLE", "  ", List.of(), source, source);

        assertThatThrownBy(() -> new RolePermissionCatalogValidator().validate(
                List.of(permission), List.of(role)))
                .isInstanceOf(CatalogValidationException.class)
                .hasMessageContaining("descripción del rol no puede estar vacía")
                .hasMessageContaining("roles/test.yaml:2 [description]");
    }

    private String roleDescription(String name) {
        return jdbcTemplate.queryForObject(
                "SELECT description FROM roles WHERE name = ? AND deleted_at IS NULL", String.class, name);
    }
}
