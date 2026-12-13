package es.bancosol.api.roles.dto;

import java.util.List;

public record CatalogRole(String name, String description, List<CatalogPermissionReference> permissions,
        CatalogSource nameSource, CatalogSource descriptionSource) {
    public CatalogRole(String name, List<CatalogPermissionReference> permissions, CatalogSource nameSource) {
        this(name, null, permissions, nameSource, null);
    }
}
