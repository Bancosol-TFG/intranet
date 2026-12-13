package es.bancosol.api.roles.service;

import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import es.bancosol.api.auth.service.PermissionChangeTracker;
import es.bancosol.api.auth.service.RefreshTokenStore;
import es.bancosol.api.roles.dto.PermissionResponse;
import es.bancosol.api.roles.dto.RolePermissionBatchRequest;
import es.bancosol.api.roles.dto.RolePermissionUpdate;
import es.bancosol.api.roles.entity.Permission;
import es.bancosol.api.roles.entity.Role;
import es.bancosol.api.roles.entity.RolePermission;
import es.bancosol.api.roles.repository.PermissionRepository;
import es.bancosol.api.roles.repository.RolePermissionRepository;
import es.bancosol.api.roles.repository.RoleRepository;
import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class RolePermissionService {
    private static final int ADMIN_ROLE_ID = 1;

    private final RoleRepository roleRepository;
    private final PermissionRepository permissionRepository;
    private final RolePermissionRepository rolePermissionRepository;
    private final PermissionChangeTracker permissionChangeTracker;
    private final RefreshTokenStore refreshTokenStore;

    public List<PermissionResponse> list(Integer roleId) {
        findRole(roleId);
        return rolePermissionRepository
                .findByRole_IdAndDeletedAtIsNullAndPermission_DeletedAtIsNullOrderByPermission_NameAsc(roleId)
                .stream()
                .map(rolePermission -> PermissionResponse.from(rolePermission.getPermission()))
                .toList();
    }

    @Transactional
    public void assign(Integer roleId, Integer permissionId) {
        Role role = findEditableRole(roleId);
        Permission permission = findPermission(permissionId);

        if (rolePermissionRepository
                .findByRole_IdAndPermission_IdAndDeletedAtIsNull(roleId, permissionId)
                .isPresent()) {
            return;
        }

        RolePermission previousAssignment = rolePermissionRepository
                .findByRole_IdAndPermission_IdAndDeletedAtIsNotNull(roleId, permissionId)
                .orElse(null);
        if (previousAssignment != null) {
            previousAssignment.setDeletedAt(null);
            rolePermissionRepository.saveAndFlush(previousAssignment);
            invalidateSessions();
            return;
        }

        rolePermissionRepository.saveAndFlush(new RolePermission(role, permission));
        invalidateSessions();
    }

    @Transactional
    public void revoke(Integer roleId, Integer permissionId) {
        findEditableRole(roleId);
        findPermission(permissionId);
        rolePermissionRepository.findByRole_IdAndPermission_IdAndDeletedAtIsNull(roleId, permissionId)
                .ifPresent(rolePermission -> {
                    rolePermission.setDeletedAt(Instant.now());
                    rolePermissionRepository.saveAndFlush(rolePermission);
                    invalidateSessions();
                });
    }

    @Transactional
    public void updatePermissions(RolePermissionBatchRequest request) {
        Map<Integer, Role> roles = resolveEditableRoles(request.roles());
        Map<Integer, Permission> permissions = resolvePermissions(request.roles());
        List<RolePermission> changedAssignments = new ArrayList<>();
        Instant now = Instant.now();

        for (RolePermissionUpdate update : request.roles()) {
            Role role = roles.get(update.roleId());
            Set<Integer> desiredPermissionIds = new HashSet<>(update.permissionIds());
            List<RolePermission> activeAssignments =
                    rolePermissionRepository.findByRole_IdAndDeletedAtIsNull(role.getId());
            Map<Integer, RolePermission> activeByPermissionId = new HashMap<>();
            for (RolePermission assignment : activeAssignments) {
                Integer assignedPermissionId = assignment.getPermission().getId();
                activeByPermissionId.put(assignedPermissionId, assignment);
                if (!desiredPermissionIds.contains(assignedPermissionId)) {
                    assignment.setDeletedAt(now);
                    changedAssignments.add(assignment);
                }
            }

            for (Integer permissionId : desiredPermissionIds) {
                if (activeByPermissionId.containsKey(permissionId)) {
                    continue;
                }
                RolePermission previousAssignment = rolePermissionRepository
                        .findByRole_IdAndPermission_IdAndDeletedAtIsNotNull(role.getId(), permissionId)
                        .orElse(null);
                if (previousAssignment == null) {
                    changedAssignments.add(new RolePermission(role, permissions.get(permissionId)));
                } else {
                    previousAssignment.setDeletedAt(null);
                    changedAssignments.add(previousAssignment);
                }
            }
        }

        if (changedAssignments.isEmpty()) {
            return;
        }
        rolePermissionRepository.saveAllAndFlush(changedAssignments);
        invalidateSessions();
    }

    private Map<Integer, Role> resolveEditableRoles(List<RolePermissionUpdate> updates) {
        Map<Integer, Role> roles = new HashMap<>();
        for (RolePermissionUpdate update : updates) {
            Role role = findEditableRole(update.roleId());
            roles.put(role.getId(), role);
        }
        return roles;
    }

    private Map<Integer, Permission> resolvePermissions(List<RolePermissionUpdate> updates) {
        Map<Integer, Permission> permissions = new HashMap<>();
        for (RolePermissionUpdate update : updates) {
            for (Integer permissionId : update.permissionIds()) {
                if (!permissions.containsKey(permissionId)) {
                    permissions.put(permissionId, findPermission(permissionId));
                }
            }
        }
        return permissions;
    }

    private Role findEditableRole(Integer roleId) {
        Role role = findRole(roleId);
        if (role.getId() == ADMIN_ROLE_ID) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "El rol principal no se puede modificar.");
        }
        return role;
    }

    private void invalidateSessions() {
        Instant now = Instant.now();
        refreshTokenStore.revokeAllActive(now);
        permissionChangeTracker.markChangedAfterCommit();
    }

    private Role findRole(Integer roleId) {
        return roleRepository.findById(roleId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
    }

    private Permission findPermission(Integer permissionId) {
        return permissionRepository.findByIdAndDeletedAtIsNull(permissionId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
    }
}
