package es.bancosol.api.roles.dto;

import java.util.List;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

@UniquePermissionIds
public record RolePermissionUpdate(@NotNull @Positive Integer roleId,
                                   @NotNull List<@NotNull @Positive Integer> permissionIds) {
}
