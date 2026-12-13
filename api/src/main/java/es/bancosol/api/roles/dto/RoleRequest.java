package es.bancosol.api.roles.dto;

import es.bancosol.api.common.validation.ShortText;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

public record RoleRequest(
        @NotBlank @ShortText String name,
        @Pattern(regexp = "(?sU).*\\S.*", message = "La descripción no puede estar vacía.") String description) {
}
