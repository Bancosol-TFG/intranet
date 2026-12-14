import { useCallback, useMemo } from "react";
import { useSessionUser } from "../../features/auth/useAuth";
import {
  hasAllPermissions,
  hasAnyPermission,
  hasPermission,
  matchesPermission,
  type PermissionCode,
  type PermissionRequirement,
} from "./permissions";

export function usePermissions() {
  const user = useSessionUser();
  const permissionSet = useMemo<ReadonlySet<string>>(
    () => new Set(user?.permissions ?? []),
    [user?.permissions],
  );

  const has = useCallback(
    (permission: PermissionCode) => hasPermission(permissionSet, permission),
    [permissionSet],
  );

  const hasAny = useCallback(
    (requiredPermissions: readonly PermissionCode[]) =>
      hasAnyPermission(permissionSet, requiredPermissions),
    [permissionSet],
  );

  const hasAll = useCallback(
    (requiredPermissions: readonly PermissionCode[]) =>
      hasAllPermissions(permissionSet, requiredPermissions),
    [permissionSet],
  );

  const matches = useCallback(
    (requirement?: PermissionRequirement) => matchesPermission(permissionSet, requirement),
    [permissionSet],
  );

  return { permissions: permissionSet, has, hasAny, hasAll, matches };
}
