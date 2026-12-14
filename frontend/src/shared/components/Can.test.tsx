import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { clearSession, startSession } from "../api/session";
import { PERMISSIONS } from "../permissions/permissions";
import { Can } from "./Can";

function authenticate(permissions: string[], roles: string[] = ["ADMIN"]) {
  startSession({
    accessToken: "jwt-token",
    expiresIn: 900,
    user: {
      id: 1,
      email: "admin@bancosol.com",
      firstName: "María",
      surname: "García",
      roles,
      permissions,
      mustChangePassword: false,
    },
  });
}

describe("Can", () => {
  afterEach(() => {
    clearSession();
  });

  it("renders children when the user has the required permission", () => {
    authenticate([PERMISSIONS.CAMPAIGN_TYPE_CREATE], ["COORDINATOR"]);

    render(
      <Can permission={PERMISSIONS.CAMPAIGN_TYPE_CREATE}>
        <button type="button">Añadir</button>
      </Can>,
    );

    expect(screen.getByRole("button", { name: "Añadir" })).toBeInTheDocument();
  });

  it("ignores the ADMIN role when the permission is missing and renders fallback", () => {
    authenticate([], ["ADMIN"]);

    render(
      <Can permission={PERMISSIONS.CAMPAIGN_TYPE_LIST} fallback={<p>Sin permiso de lectura</p>}>
        <p>Listado visible</p>
      </Can>,
    );

    expect(screen.queryByText("Listado visible")).not.toBeInTheDocument();
    expect(screen.getByText("Sin permiso de lectura")).toBeInTheDocument();
  });

  it("supports anyOf (OR) and allOf (AND) rules", () => {
    authenticate([PERMISSIONS.CAMPAIGN_TYPE_UPDATE], ["COORDINATOR"]);

    render(
      <>
        <Can anyOf={[PERMISSIONS.CAMPAIGN_TYPE_UPDATE, PERMISSIONS.CAMPAIGN_TYPE_DELETE]}>
          <span>Acciones OR</span>
        </Can>
        <Can allOf={[PERMISSIONS.CAMPAIGN_TYPE_UPDATE, PERMISSIONS.CAMPAIGN_TYPE_DELETE]}>
          <span>Acciones AND</span>
        </Can>
      </>,
    );

    expect(screen.getByText("Acciones OR")).toBeInTheDocument();
    expect(screen.queryByText("Acciones AND")).not.toBeInTheDocument();
  });
});
