package es.bancosol.api.roles.dto;

import java.lang.annotation.Retention;
import java.lang.annotation.Target;
import jakarta.validation.Constraint;
import jakarta.validation.Payload;

import static java.lang.annotation.ElementType.TYPE;
import static java.lang.annotation.RetentionPolicy.RUNTIME;

@Target(TYPE)
@Retention(RUNTIME)
@Constraint(validatedBy = UniqueRoleIdsValidator.class)
public @interface UniqueRoleIds {
    String message() default "roleIds must be unique";
    Class<?>[] groups() default {};
    Class<? extends Payload>[] payload() default {};
}
