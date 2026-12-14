import type { ReactNode } from "react";
import type { PermissionCode, PermissionRequirement } from "../permissions/permissions";
import { usePermissions } from "../permissions/usePermissions";

type CanProps = (
  | { permission: PermissionCode; anyOf?: never; allOf?: never }
  | { anyOf: readonly PermissionCode[]; permission?: never; allOf?: never }
  | { allOf: readonly PermissionCode[]; permission?: never; anyOf?: never }
) & {
  fallback?: ReactNode;
  children: ReactNode;
};

function toRequirement(props: CanProps): PermissionRequirement {
  if ("permission" in props && props.permission !== undefined) {
    return props.permission;
  }
  if ("anyOf" in props && props.anyOf !== undefined) {
    return { anyOf: props.anyOf };
  }
  return { allOf: props.allOf ?? [] };
}

export function Can(props: CanProps) {
  const { matches } = usePermissions();
  return matches(toRequirement(props)) ? <>{props.children}</> : <>{props.fallback ?? null}</>;
}
