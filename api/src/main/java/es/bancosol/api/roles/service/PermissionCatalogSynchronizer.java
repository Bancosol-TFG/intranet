package es.bancosol.api.roles.service;

import java.time.Instant;
import java.util.HashSet;
import java.util.Set;
import es.bancosol.api.auth.service.PermissionChangeTracker;
import es.bancosol.api.auth.service.RefreshTokenStore;
import es.bancosol.api.roles.dto.RolePermissionCatalog;
import es.bancosol.api.roles.repository.RolePermissionCatalogRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
@RequiredArgsConstructor
@Order(Ordered.HIGHEST_PRECEDENCE)
public class PermissionCatalogSynchronizer implements ApplicationRunner {
    private static final String PROPERTY_NAME = "roles-and-permission-sync";
    private static final String IF_EMPTY = "IF_EMPTY";
    private static final String FORCE = "FORCE";
    private static final String CHECK = "CHECK";
    private static final String OFF = "OFF";

    private final RolePermissionCatalogRepository catalogRepository;
    private final RolePermissionCatalogDatabaseChecker databaseChecker;
    private final RolePermissionCatalogChecker catalogChecker;
    private final PermissionChangeTracker permissionChangeTracker;
    private final RefreshTokenStore refreshTokenStore;
    private final RolePermissionCatalogLoader catalogLoader = new RolePermissionCatalogLoader();

    @Value("${roles-and-permission-sync}")
    private String syncMode;

    @Override
    @Transactional
    public void run(ApplicationArguments arguments) {
        validateMode();
        if (OFF.equals(syncMode)) {
            catalogChecker.checkEndpointsAgainstDatabase();
            return;
        }

        catalogRepository.acquireAdvisoryLock();
        RolePermissionCatalog catalog = catalogLoader.load();
        if (CHECK.equals(syncMode)) {
            checkCatalog(catalog);
            return;
        }

        Set<RolePermissionCatalogRepository.ActiveRolePermissionAssignment> assignmentsBefore =
                new HashSet<>(catalogRepository.findActiveRolePermissionAssignments());
        switch (syncMode) {
            case IF_EMPTY -> synchronizeIfEmpty(catalog);
            case FORCE -> synchronizeForce(catalog);
            default -> throw invalidMode();
        }

        Set<RolePermissionCatalogRepository.ActiveRolePermissionAssignment> assignmentsAfter =
                new HashSet<>(catalogRepository.findActiveRolePermissionAssignments());
        if (!assignmentsBefore.equals(assignmentsAfter)) {
            refreshTokenStore.revokeAllActive(Instant.now());
            permissionChangeTracker.markChangedAfterCommit();
        }
    }

    private void synchronizeIfEmpty(RolePermissionCatalog catalog) {
        if (catalogRepository.isInitialized()) {
            databaseChecker.checkPermissions(catalog);
            catalogChecker.checkCatalog(catalog);
            return;
        }

        catalogRepository.initializeCatalog(catalog);
        databaseChecker.checkPermissions(catalog);
        databaseChecker.checkRoles(catalog);
        catalogChecker.checkCatalog(catalog);
        catalogRepository.markInitialized();
    }

    private void synchronizeForce(RolePermissionCatalog catalog) {
        catalogRepository.reconcileCatalog(catalog);
        databaseChecker.checkPermissions(catalog);
        databaseChecker.checkRoles(catalog);
        catalogChecker.checkCatalog(catalog);
        catalogRepository.markInitialized();
    }

    private void checkCatalog(RolePermissionCatalog catalog) {
        databaseChecker.checkPermissions(catalog);
        databaseChecker.checkRoles(catalog);
        catalogChecker.checkCatalog(catalog);
    }

    private void validateMode() {
        if (!IF_EMPTY.equals(syncMode) && !FORCE.equals(syncMode)
                && !CHECK.equals(syncMode) && !OFF.equals(syncMode)) {
            throw invalidMode();
        }
    }

    private IllegalStateException invalidMode() {
        return new IllegalStateException("Valor no válido para la propiedad '" + PROPERTY_NAME + "': '"
                + syncMode + "'. Valores válidos: IF_EMPTY, FORCE, CHECK, OFF.");
    }
}
