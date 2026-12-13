import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { rolesApi, type RolePermissionsUpdatePayload } from "./rolesApi";
import type { RolePayload } from "./rolesTypes";

export const rolesQueryKeys = {
  all: ["roles"] as const,
  list: () => [...rolesQueryKeys.all, "list"] as const,
  permissions: () => ["permissions"] as const,
  rolePermissions: (roleId: number) => [...rolesQueryKeys.all, roleId, "permissions"] as const,
};

type RolePermissionVariables = {
  roleId: number;
  permissionId: number;
};

export function useRoles(enabled = true) {
  return useQuery({
    queryKey: rolesQueryKeys.list(),
    queryFn: () => rolesApi.listAll(),
    enabled,
  });
}

export function usePermissionCatalog(enabled = true) {
  return useQuery({
    queryKey: rolesQueryKeys.permissions(),
    queryFn: () => rolesApi.listPermissionCatalog(),
    enabled,
  });
}

export function useRolePermissions(roleId: number, enabled = true) {
  return useQuery({
    queryKey: rolesQueryKeys.rolePermissions(roleId),
    queryFn: () => rolesApi.listPermissions(roleId),
    enabled,
  });
}

export function useCreateRole() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: RolePayload) => rolesApi.create(payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: rolesQueryKeys.all }),
  });
}

export function useAssignRolePermission() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ roleId, permissionId }: RolePermissionVariables) =>
      rolesApi.assignPermission(roleId, permissionId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: rolesQueryKeys.all }),
  });
}

export function useRevokeRolePermission() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ roleId, permissionId }: RolePermissionVariables) =>
      rolesApi.revokePermission(roleId, permissionId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: rolesQueryKeys.all }),
  });
}

export function useUpdateRolePermissions() {
  return useMutation({
    mutationFn: (payload: RolePermissionsUpdatePayload) => rolesApi.updatePermissions(payload),
  });
}
