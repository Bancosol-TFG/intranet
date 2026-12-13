package es.bancosol.api.roles.dto;

import java.util.List;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;

@UniqueRoleIds
public record RolePermissionBatchRequest(@NotNull List<@NotNull @Valid RolePermissionUpdate> roles) {
}
