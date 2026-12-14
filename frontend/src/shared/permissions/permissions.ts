export const PERMISSIONS = {
  ZONE_LIST: "ZONE_LIST",
  ZONE_READ: "ZONE_READ",
  ZONE_CREATE: "ZONE_CREATE",
  ZONE_UPDATE: "ZONE_UPDATE",
  ZONE_DELETE: "ZONE_DELETE",
  LOCALITY_LIST: "LOCALITY_LIST",
  LOCALITY_READ: "LOCALITY_READ",
  LOCALITY_CREATE: "LOCALITY_CREATE",
  LOCALITY_UPDATE: "LOCALITY_UPDATE",
  LOCALITY_DELETE: "LOCALITY_DELETE",
  COLLABORATOR_LIST: "COLLABORATOR_LIST",
  COLLABORATOR_READ: "COLLABORATOR_READ",
  COLLABORATOR_CREATE: "COLLABORATOR_CREATE",
  COLLABORATOR_UPDATE: "COLLABORATOR_UPDATE",
  COLLABORATOR_DELETE: "COLLABORATOR_DELETE",
  CONTACT_LIST: "CONTACT_LIST",
  CONTACT_READ: "CONTACT_READ",
  CONTACT_CREATE: "CONTACT_CREATE",
  CONTACT_UPDATE: "CONTACT_UPDATE",
  CONTACT_DELETE: "CONTACT_DELETE",
  CAMPAIGN_LIST: "CAMPAIGN_LIST",
  CAMPAIGN_READ: "CAMPAIGN_READ",
  CAMPAIGN_CREATE: "CAMPAIGN_CREATE",
  CAMPAIGN_UPDATE: "CAMPAIGN_UPDATE",
  CAMPAIGN_DELETE: "CAMPAIGN_DELETE",
  CAMPAIGN_TYPE_LIST: "CAMPAIGN_TYPE_LIST",
  CAMPAIGN_TYPE_READ: "CAMPAIGN_TYPE_READ",
  CAMPAIGN_TYPE_CREATE: "CAMPAIGN_TYPE_CREATE",
  CAMPAIGN_TYPE_UPDATE: "CAMPAIGN_TYPE_UPDATE",
  CAMPAIGN_TYPE_DELETE: "CAMPAIGN_TYPE_DELETE",
  CHAIN_LIST: "CHAIN_LIST",
  CHAIN_READ: "CHAIN_READ",
  CHAIN_CREATE: "CHAIN_CREATE",
  CHAIN_UPDATE: "CHAIN_UPDATE",
  CHAIN_DELETE: "CHAIN_DELETE",
  STORE_LIST: "STORE_LIST",
  STORE_READ: "STORE_READ",
  STORE_CREATE: "STORE_CREATE",
  STORE_UPDATE: "STORE_UPDATE",
  STORE_DELETE: "STORE_DELETE",
  SCHEDULE_LIST: "SCHEDULE_LIST",
  SCHEDULE_CREATE: "SCHEDULE_CREATE",
  SCHEDULE_UPDATE: "SCHEDULE_UPDATE",
  SCHEDULE_DELETE: "SCHEDULE_DELETE",
  SCHEDULE_EXCEPTION_LIST: "SCHEDULE_EXCEPTION_LIST",
  SCHEDULE_EXCEPTION_CREATE: "SCHEDULE_EXCEPTION_CREATE",
  SCHEDULE_EXCEPTION_UPDATE: "SCHEDULE_EXCEPTION_UPDATE",
  SCHEDULE_EXCEPTION_DELETE: "SCHEDULE_EXCEPTION_DELETE",
  EFFECTIVE_SCHEDULE_READ: "EFFECTIVE_SCHEDULE_READ",
  ROLE_LIST: "ROLE_LIST",
  ROLE_CREATE: "ROLE_CREATE",
  PERMISSION_LIST: "PERMISSION_LIST",
  ROLE_PERMISSION_LIST: "ROLE_PERMISSION_LIST",
  ROLE_PERMISSION_ASSIGN: "ROLE_PERMISSION_ASSIGN",
  ROLE_PERMISSION_REVOKE: "ROLE_PERMISSION_REVOKE",
  USER_CREATE: "USER_CREATE",
} as const;

export type PermissionCode = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export type PermissionRequirement =
  | PermissionCode
  | { anyOf: readonly PermissionCode[] }
  | { allOf: readonly PermissionCode[] };

export type PermissionCollection = ReadonlySet<string> | readonly string[];

function toPermissionSet(userPermissions: PermissionCollection): ReadonlySet<string> {
  return userPermissions instanceof Set ? userPermissions : new Set(userPermissions);
}

export function hasPermission(
  userPermissions: PermissionCollection,
  permission: PermissionCode,
): boolean {
  return toPermissionSet(userPermissions).has(permission);
}

export function hasAnyPermission(
  userPermissions: PermissionCollection,
  requiredPermissions: readonly PermissionCode[],
): boolean {
  if (requiredPermissions.length === 0) {
    return false;
  }
  const granted = toPermissionSet(userPermissions);
  return requiredPermissions.some((permission) => granted.has(permission));
}

export function hasAllPermissions(
  userPermissions: PermissionCollection,
  requiredPermissions: readonly PermissionCode[],
): boolean {
  if (requiredPermissions.length === 0) {
    return false;
  }
  const granted = toPermissionSet(userPermissions);
  return requiredPermissions.every((permission) => granted.has(permission));
}

export function matchesPermission(
  userPermissions: PermissionCollection,
  requirement?: PermissionRequirement,
): boolean {
  if (requirement === undefined) {
    return true;
  }
  if (typeof requirement === "string") {
    return hasPermission(userPermissions, requirement);
  }
  if ("anyOf" in requirement) {
    return hasAnyPermission(userPermissions, requirement.anyOf);
  }
  return hasAllPermissions(userPermissions, requirement.allOf);
}

export function filterByPermissions<TItem extends { access?: PermissionRequirement }>(
  items: readonly TItem[],
  userPermissions: PermissionCollection,
): TItem[] {
  const granted = toPermissionSet(userPermissions);
  return items.filter((item) => matchesPermission(granted, item.access));
}
