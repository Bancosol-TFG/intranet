import { describe, expect, it } from "vitest";
import {
  filterByPermissions,
  hasAllPermissions,
  hasAnyPermission,
  hasPermission,
  matchesPermission,
  PERMISSIONS,
  type PermissionRequirement,
} from "./permissions";

describe("permissions helpers", () => {
  it("evaluates single, anyOf (OR) and allOf (AND) requirements", () => {
    const userPermissions = [PERMISSIONS.CAMPAIGN_TYPE_CREATE, PERMISSIONS.ZONE_LIST];

    expect(hasPermission(userPermissions, PERMISSIONS.CAMPAIGN_TYPE_CREATE)).toBe(true);
    expect(hasPermission(userPermissions, PERMISSIONS.CAMPAIGN_TYPE_LIST)).toBe(false);

    expect(
      hasAnyPermission(userPermissions, [
        PERMISSIONS.CAMPAIGN_TYPE_LIST,
        PERMISSIONS.CAMPAIGN_TYPE_CREATE,
      ]),
    ).toBe(true);
    expect(
      hasAnyPermission(userPermissions, [
        PERMISSIONS.CAMPAIGN_TYPE_LIST,
        PERMISSIONS.CAMPAIGN_TYPE_DELETE,
      ]),
    ).toBe(false);

    expect(
      hasAllPermissions(userPermissions, [PERMISSIONS.CAMPAIGN_TYPE_CREATE, PERMISSIONS.ZONE_LIST]),
    ).toBe(true);
    expect(
      hasAllPermissions(userPermissions, [
        PERMISSIONS.CAMPAIGN_TYPE_CREATE,
        PERMISSIONS.CAMPAIGN_TYPE_LIST,
      ]),
    ).toBe(false);
  });

  it("allows undefined requirements and denies empty requirement lists", () => {
    const userPermissions = [PERMISSIONS.USER_CREATE];

    expect(matchesPermission(userPermissions, undefined)).toBe(true);
    expect(matchesPermission(userPermissions, { anyOf: [] })).toBe(false);
    expect(matchesPermission(userPermissions, { allOf: [] })).toBe(false);
  });

  it("filters declarative item collections by their access requirement", () => {
    const items: { id: string; access?: PermissionRequirement }[] = [
      { id: "open" },
      { id: "single", access: PERMISSIONS.STORE_LIST },
      {
        id: "or-group",
        access: { anyOf: [PERMISSIONS.CAMPAIGN_TYPE_LIST, PERMISSIONS.CAMPAIGN_TYPE_CREATE] },
      },
      {
        id: "and-group",
        access: { allOf: [PERMISSIONS.ROLE_LIST, PERMISSIONS.PERMISSION_LIST] },
      },
    ];

    const visible = filterByPermissions(items, [
      PERMISSIONS.CAMPAIGN_TYPE_CREATE,
      PERMISSIONS.ROLE_LIST,
    ]);

    expect(visible.map((item) => item.id)).toEqual(["open", "or-group"]);
  });
});
