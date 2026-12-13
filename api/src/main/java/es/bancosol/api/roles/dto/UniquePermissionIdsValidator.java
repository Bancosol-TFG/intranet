package es.bancosol.api.roles.dto;

import java.util.HashSet;
import es.bancosol.api.common.validation.FieldViolations;
import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;

public class UniquePermissionIdsValidator implements ConstraintValidator<UniquePermissionIds, RolePermissionUpdate> {
    private static final String PERMISSION_IDS_FIELD = "permissionIds";

    @Override
    public boolean isValid(RolePermissionUpdate update, ConstraintValidatorContext context) {
        if (update == null || update.permissionIds() == null) {
            return true;
        }
        HashSet<Integer> permissionIds = new HashSet<>();
        boolean unique = update.permissionIds().stream()
                .filter(permissionId -> permissionId != null)
                .allMatch(permissionIds::add);
        return unique || FieldViolations.reject(context, PERMISSION_IDS_FIELD);
    }
}
