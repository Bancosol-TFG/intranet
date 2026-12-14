import { render, screen } from "@testing-library/react";
import { Home, Shield, Users } from "lucide-react";
import { describe, expect, it } from "vitest";
import {
  filterByPermissions,
  PERMISSIONS,
  type PermissionRequirement,
} from "../permissions/permissions";
import { GENERAL_NAV_GROUP, Sidebar, type NavItem } from "./Sidebar";

type RestrictedNavItem = NavItem & { access?: PermissionRequirement };

const SAMPLE_ITEMS: RestrictedNavItem[] = [
  { label: "Inicio", icon: Home, group: GENERAL_NAV_GROUP },
  { label: "Usuarios", icon: Users, group: "Administración", access: PERMISSIONS.USER_CREATE },
  {
    label: "Roles",
    icon: Shield,
    group: "Administración",
    access: { anyOf: [PERMISSIONS.ROLE_LIST, PERMISSIONS.ROLE_CREATE] },
  },
];

describe("Sidebar with filtered permissions", () => {
  it("hides an entire section and its heading when none of its items are permitted", () => {
    const visibleItems = filterByPermissions(SAMPLE_ITEMS, []);

    render(<Sidebar items={visibleItems} />);

    expect(screen.getByRole("button", { name: "Inicio" })).toBeInTheDocument();
    expect(screen.queryByText("Administración")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Usuarios" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Roles" })).not.toBeInTheDocument();
  });

  it("shows the section when at least one item satisfies its permission rule", () => {
    const visibleItems = filterByPermissions(SAMPLE_ITEMS, [PERMISSIONS.ROLE_CREATE]);

    render(<Sidebar items={visibleItems} />);

    expect(screen.getByText("Administración")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Usuarios" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Roles" })).toBeInTheDocument();
  });
});
