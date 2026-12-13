package es.bancosol.api.roles.dto;

import es.bancosol.api.roles.entity.Role;

public record RoleResponse(Integer id, String name, String description, long userCount) {
    public static RoleResponse from(Role role, long userCount) {
        return new RoleResponse(role.getId(), role.getName(), role.getDescription(), userCount);
    }
}
