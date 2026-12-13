package es.bancosol.api.roles.dto;

import java.lang.annotation.Retention;
import java.lang.annotation.Target;
import jakarta.validation.Constraint;
import jakarta.validation.Payload;

import static java.lang.annotation.ElementType.TYPE;
import static java.lang.annotation.RetentionPolicy.RUNTIME;

@Target(TYPE)
@Retention(RUNTIME)
@Constraint(validatedBy = UniquePermissionIdsValidator.class)
public @interface UniquePermissionIds {
    String message() default "permissionIds must be unique";
    Class<?>[] groups() default {};
    Class<? extends Payload>[] payload() default {};
}
