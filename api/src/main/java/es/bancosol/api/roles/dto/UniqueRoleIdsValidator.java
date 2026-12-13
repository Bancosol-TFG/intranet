package es.bancosol.api.roles.dto;

import java.util.HashSet;
import es.bancosol.api.common.validation.FieldViolations;
import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;

public class UniqueRoleIdsValidator implements ConstraintValidator<UniqueRoleIds, RolePermissionBatchRequest> {
    private static final String ROLES_FIELD = "roles";

    @Override
    public boolean isValid(RolePermissionBatchRequest request, ConstraintValidatorContext context) {
        if (request == null || request.roles() == null) {
            return true;
        }
        HashSet<Integer> roleIds = new HashSet<>();
        boolean unique = request.roles().stream()
                .filter(role -> role != null && role.roleId() != null)
                .allMatch(role -> roleIds.add(role.roleId()));
        return unique || FieldViolations.reject(context, ROLES_FIELD);
    }
}
