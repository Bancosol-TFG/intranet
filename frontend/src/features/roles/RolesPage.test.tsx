import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { PropsWithChildren } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { navigationForPermissions } from "../../app/navigation";
import { routeTree } from "../../routeTree.gen";
import { clearSession, startSession } from "../../shared/api/session";
import { RolesPage } from "./RolesPage";

const ROLE = {
  id: 1,
  name: "Administrador",
  description: "Administración de la intranet",
  userCount: 3,
};
const VOLUNTEER_ROLE = {
  id: 2,
  name: "Voluntario",
  description: null,
  userCount: 1,
};
const PERMISSIONS = [
  { id: 10, name: "ROLE_LIST", description: "Consultar roles" },
  { id: 11, name: "USER_CREATE", description: "Crear usuarios" },
];

function jsonResponse(status: number, body?: unknown) {
  return new Response(body === undefined ? null : JSON.stringify(body), { status });
}

function pageResponse(content: unknown[]) {
  return {
    content,
    page: { size: 100, number: 0, totalElements: content.length, totalPages: 1 },
  };
}

function authenticateWith(permissions: string[]) {
  startSession({
    accessToken: "test-token",
    expiresIn: 900,
    user: {
      id: 1,
      email: "manager@bancosol.com",
      firstName: "Ada",
      surname: "Lovelace",
      roles: ["MANAGER"],
      permissions,
      mustChangePassword: false,
    },
  });
}

function renderRolesPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  function Wrapper({ children }: PropsWithChildren) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  }
  return render(<RolesPage />, { wrapper: Wrapper });
}

afterEach(() => {
  clearSession();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("RolesPage", () => {
  it("protects direct access and does not request roles or permissions without ROLE_LIST", async () => {
    authenticateWith(["PERMISSION_LIST", "ROLE_PERMISSION_LIST"]);
    const fetchMock = vi.spyOn(globalThis, "fetch");
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    const router = createRouter({
      routeTree,
      history: createMemoryHistory({ initialEntries: ["/roles"] }),
    });
    function Wrapper({ children }: PropsWithChildren) {
      return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
    }

    render(<RouterProvider router={router} />, { wrapper: Wrapper });

    expect(
      await screen.findByText("Tu rol no tiene permiso para consultar los roles."),
    ).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("shows all role cards, including roles without descriptions, and the complete read-only matrix", async () => {
    authenticateWith(["ROLE_LIST", "PERMISSION_LIST", "ROLE_PERMISSION_LIST"]);
    vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
      const url = new URL(String(input));
      if (url.pathname === "/roles") {
        return Promise.resolve(jsonResponse(200, pageResponse([VOLUNTEER_ROLE, ROLE])));
      }
      if (url.pathname === "/permissions") {
        return Promise.resolve(jsonResponse(200, PERMISSIONS));
      }
      if (url.pathname === "/roles/1/permissions") {
        return Promise.resolve(jsonResponse(200, [PERMISSIONS[0]]));
      }
      if (url.pathname === "/roles/2/permissions") {
        return Promise.resolve(jsonResponse(200, [PERMISSIONS[1]]));
      }
      return Promise.resolve(jsonResponse(404));
    });

    renderRolesPage();

    expect(await screen.findByRole("heading", { name: "Administrador" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Voluntario" })).toBeInTheDocument();
    expect(screen.getByText("Administración de la intranet")).toBeInTheDocument();
    expect(screen.getByText("Sin descripción disponible.")).toBeInTheDocument();
    expect(screen.getByText("3 usuarios")).toBeInTheDocument();
    expect(screen.getByText("1 usuario")).toBeInTheDocument();

    const matrix = await screen.findByRole("table", { name: "Matriz de permisos por rol" });
    const matrixCard = screen
      .getByRole("heading", { name: "Matriz de permisos" })
      .closest("section");
    const matrixScrollRegion = screen.getByRole("region", {
      name: "Matriz desplazable de permisos",
    });
    const matrixRows = within(matrix).getAllByRole("row");
    const matrixScrollContainer = matrix.parentElement;
    const matrixHeaderRow = matrixRows[0]!;
    const matrixBodyRow = matrixRows[1]!;
    expect(matrixCard).toHaveClass("h-[80vh]");
    expect(matrixScrollRegion).toContainElement(matrix);
    expect(matrixScrollRegion).toHaveClass("[contain:paint]");
    expect(matrix.tagName).toBe("TABLE");
    expect(matrixScrollContainer).toHaveClass("overflow-auto", "[scrollbar-gutter:stable]");
    expect(matrixRows).toHaveLength(3);
    expect(matrixHeaderRow.children[0]).toHaveClass("sticky", "top-0", "left-0");
    expect(matrixHeaderRow.children[1]).toHaveClass("sticky", "top-0");
    expect(matrixBodyRow.children[0]).toHaveClass("sticky", "left-0");
    expect(matrixHeaderRow.children).toHaveLength(3);
    expect(matrixBodyRow.children).toHaveLength(3);
    expect(within(matrix).getByRole("rowheader", { name: "Consultar roles" })).toBeInTheDocument();
    expect(within(matrix).getByRole("rowheader", { name: "Crear usuarios" })).toBeInTheDocument();
    expect(within(matrix).getByRole("rowheader", { name: "Consultar roles" })).toHaveClass(
      "sticky",
      "left-0",
    );
    expect(within(matrix).queryByText("ROLE_LIST")).not.toBeInTheDocument();
    expect(within(matrix).queryByText("USER_CREATE")).not.toBeInTheDocument();
    expect(within(matrix).getByRole("columnheader", { name: "Administrador" })).toBeInTheDocument();
    expect(within(matrix).getByRole("columnheader", { name: "Voluntario" })).toBeInTheDocument();
    expect(
      within(matrix)
        .getAllByRole("columnheader")
        .map((columnHeader) => columnHeader.textContent?.trim()),
    ).toEqual(["Permiso", "Administrador", "Voluntario"]);

    const checkboxes = within(matrix).getAllByRole("checkbox");
    expect(checkboxes).toHaveLength(4);
    expect(checkboxes.filter((checkbox) => (checkbox as HTMLInputElement).checked)).toHaveLength(2);
    expect(checkboxes.every((checkbox) => (checkbox as HTMLInputElement).disabled)).toBe(true);
  });

  it("does not fetch matrix data when matrix permissions are missing", async () => {
    authenticateWith(["ROLE_LIST"]);
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(jsonResponse(200, pageResponse([ROLE])));

    renderRolesPage();

    expect(await screen.findByText(/Necesitas el permiso PERMISSION_LIST/)).toBeInTheDocument();
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain("/roles?");
  });

  it("shows an empty state when the API returns no roles", async () => {
    authenticateWith(["ROLE_LIST", "PERMISSION_LIST", "ROLE_PERMISSION_LIST"]);
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(jsonResponse(200, pageResponse([])));

    renderRolesPage();

    expect(await screen.findByText("Todavía no hay roles registrados.")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("shows the loading state and retries a failed role request", async () => {
    authenticateWith(["ROLE_LIST"]);
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(jsonResponse(500))
      .mockResolvedValueOnce(jsonResponse(200, pageResponse([ROLE])));

    renderRolesPage();

    expect(screen.getByRole("status")).toHaveTextContent("Cargando roles");
    fireEvent.click(await screen.findByRole("button", { name: "Reintentar" }));

    expect(await screen.findByText("Administración de la intranet")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("shows a specific access state when the roles endpoint returns 403", async () => {
    authenticateWith(["ROLE_LIST"]);
    vi.spyOn(globalThis, "fetch").mockResolvedValue(jsonResponse(403));

    renderRolesPage();

    expect(
      await screen.findByText(
        "El servidor ha rechazado el acceso. Tu rol no tiene permiso para esta consulta.",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Reintentar" })).not.toBeInTheDocument();
  });

  it("hides Roles from navigation and the command palette without ROLE_LIST", () => {
    expect(navigationForPermissions(["PERMISSION_LIST"]).some((item) => item.to === "/roles")).toBe(
      false,
    );
    expect(navigationForPermissions(["ROLE_LIST"]).some((item) => item.to === "/roles")).toBe(true);
  });

  it("keeps the permission matrix unavailable when ROLE_PERMISSION_LIST is missing", async () => {
    authenticateWith(["ROLE_LIST", "PERMISSION_LIST"]);
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
      if (String(input).includes("/roles?")) {
        return Promise.resolve(jsonResponse(200, pageResponse([ROLE])));
      }
      return Promise.resolve(jsonResponse(200, PERMISSIONS));
    });

    renderRolesPage();

    expect(
      await screen.findByText(/Necesitas el permiso ROLE_PERMISSION_LIST/),
    ).toBeInTheDocument();
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    expect(
      fetchMock.mock.calls.some(([input]) => String(input).includes("/roles/1/permissions")),
    ).toBe(false);
  });

  it("retries a failed role-permission request", async () => {
    authenticateWith(["ROLE_LIST", "PERMISSION_LIST", "ROLE_PERMISSION_LIST"]);
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
      const url = new URL(String(input));
      if (url.pathname === "/roles") {
        return Promise.resolve(jsonResponse(200, pageResponse([ROLE])));
      }
      if (url.pathname === "/permissions") {
        return Promise.resolve(jsonResponse(200, PERMISSIONS));
      }
      if (url.pathname === "/roles/1/permissions") {
        return Promise.resolve(
          fetchMock.mock.calls.filter(([requestUrl]) =>
            String(requestUrl).includes("/roles/1/permissions"),
          ).length === 1
            ? jsonResponse(500)
            : jsonResponse(200, [PERMISSIONS[0]]),
        );
      }
      return Promise.resolve(jsonResponse(404));
    });

    renderRolesPage();

    expect(await screen.findByText("No se ha podido cargar la matriz")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Reintentar" }));

    expect(
      await screen.findByRole("table", { name: "Matriz de permisos por rol" }),
    ).toBeInTheDocument();
    expect(
      fetchMock.mock.calls.filter(([input]) => String(input).includes("/roles/1/permissions")),
    ).toHaveLength(2);
  });

  it("shows a matrix-specific forbidden error when assignments are rejected", async () => {
    authenticateWith(["ROLE_LIST", "PERMISSION_LIST", "ROLE_PERMISSION_LIST"]);
    vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
      const url = new URL(String(input));
      if (url.pathname === "/roles") {
        return Promise.resolve(jsonResponse(200, pageResponse([ROLE])));
      }
      if (url.pathname === "/permissions") {
        return Promise.resolve(jsonResponse(200, PERMISSIONS));
      }
      return Promise.resolve(jsonResponse(403));
    });

    renderRolesPage();

    expect(
      await screen.findByText(
        "Tu rol no tiene permiso para consultar las asignaciones de permisos.",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Reintentar" })).not.toBeInTheDocument();
  });
});
