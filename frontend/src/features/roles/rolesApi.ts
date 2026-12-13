import { request, type PageResponse } from "../../shared/api/client";
import type { Permission, Role, RolePayload, RolesListParams } from "./rolesTypes";

const ROLES_PATH = "/roles";
const PERMISSIONS_PATH = "/permissions";
const ROLE_PERMISSIONS_PATH = `${ROLES_PATH}/permissions`;
const PAGE_SIZE = 100;
const DEFAULT_SORT = "name,asc";

export type RolePermissionsUpdatePayload = {
  roles: {
    roleId: number;
    permissionIds: number[];
  }[];
};

function buildListPath(params: RolesListParams): string {
  const searchParams = new URLSearchParams();
  searchParams.set("page", String(params.page ?? 0));
  searchParams.set("size", String(PAGE_SIZE));
  searchParams.set("sort", DEFAULT_SORT);
  return `${ROLES_PATH}?${searchParams.toString()}`;
}

function listRoles(params: RolesListParams = {}): Promise<PageResponse<Role>> {
  return request<PageResponse<Role>>(buildListPath(params));
}

export const rolesApi = {
  list: listRoles,

  async listAll(): Promise<Role[]> {
    const firstPage = await listRoles({ page: 0 });
    const remainingPages = await Promise.all(
      Array.from({ length: Math.max(0, firstPage.page.totalPages - 1) }, (_, index) =>
        listRoles({ page: index + 1 }),
      ),
    );
    return [firstPage, ...remainingPages].flatMap((page) => page.content);
  },

  create(payload: RolePayload): Promise<Role> {
    return request<Role>(ROLES_PATH, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  listPermissions(roleId: number): Promise<Permission[]> {
    return request<Permission[]>(`${ROLES_PATH}/${roleId}/permissions`);
  },

  listPermissionCatalog(): Promise<Permission[]> {
    return request<Permission[]>(PERMISSIONS_PATH);
  },

  assignPermission(roleId: number, permissionId: number): Promise<void> {
    return request<void>(`${ROLES_PATH}/${roleId}/permissions/${permissionId}`, {
      method: "PUT",
    });
  },

  revokePermission(roleId: number, permissionId: number): Promise<void> {
    return request<void>(`${ROLES_PATH}/${roleId}/permissions/${permissionId}`, {
      method: "DELETE",
    });
  },

  updatePermissions(payload: RolePermissionsUpdatePayload): Promise<void> {
    return request<void>(ROLE_PERMISSIONS_PATH, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },
};
