import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { PropsWithChildren } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { routeTree } from "../../routeTree.gen";
import { clearSession, getCurrentUser, startSession } from "../../shared/api/session";
import { RolesPage } from "./RolesPage";
import type { Role } from "./rolesTypes";

const ADMIN_ROLE = {
  id: 1,
  name: "Administrador",
  description: "Administración",
  userCount: 1,
};
const VOLUNTEER_ROLE = {
  id: 2,
  name: "Voluntario",
  description: "Voluntariado",
  userCount: 2,
};
const COORDINATOR_ROLE = {
  id: 3,
  name: "Coordinador",
  description: "Coordinación",
  userCount: 1,
};
const PERMISSIONS = [
  { id: 10, name: "USER_CREATE", description: "Crear usuarios" },
  { id: 11, name: "USER_LIST", description: "Consultar usuarios" },
];
const READ_PERMISSIONS = ["ROLE_LIST", "PERMISSION_LIST", "ROLE_PERMISSION_LIST"];
const EDIT_PERMISSIONS = [...READ_PERMISSIONS, "ROLE_PERMISSION_UPDATE"];
const ALL_PERMISSIONS = [...EDIT_PERMISSIONS, "ROLE_CREATE"];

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

function renderRolesPage(withRouter = false) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const router = withRouter
    ? createRouter({
        routeTree,
        history: createMemoryHistory({ initialEntries: ["/roles"] }),
      })
    : null;
  function Wrapper({ children }: PropsWithChildren) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  }
  return {
    ...render(router ? <RouterProvider router={router} /> : <RolesPage />, { wrapper: Wrapper }),
    router,
  };
}

function createRoleMatrixFetch({
  initialRoles = [ADMIN_ROLE, VOLUNTEER_ROLE, COORDINATOR_ROLE],
  initialAssignments = { 1: [10, 11], 2: [11], 3: [10] } as Record<number, number[]>,
  failBatch = false,
}: {
  initialRoles?: Role[];
  initialAssignments?: Record<number, number[]>;
  failBatch?: boolean;
} = {}) {
  let roles = [...initialRoles];
  const assignments = new Map(
    Object.entries(initialAssignments).map(([roleId, permissionIds]) => [
      Number(roleId),
      [...permissionIds],
    ]),
  );
  const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const url = new URL(String(input));
    const method = init?.method ?? "GET";
    if (url.pathname === "/roles" && method === "GET") {
      return jsonResponse(200, pageResponse(roles));
    }
    if (url.pathname === "/permissions" && method === "GET") {
      return jsonResponse(200, PERMISSIONS);
    }
    if (url.pathname === "/roles/permissions" && method === "PUT") {
      if (failBatch) return jsonResponse(500);
      const payload = JSON.parse(String(init?.body)) as {
        roles: { roleId: number; permissionIds: number[] }[];
      };
      for (const role of payload.roles) assignments.set(role.roleId, role.permissionIds);
      return jsonResponse(204);
    }
    const permissionsMatch = url.pathname.match(/^\/roles\/(\d+)\/permissions$/);
    if (permissionsMatch && method === "GET") {
      const permissionIds = assignments.get(Number(permissionsMatch[1])) ?? [];
      return jsonResponse(
        200,
        PERMISSIONS.filter((permission) => permissionIds.includes(permission.id)),
      );
    }
    if (url.pathname === "/roles" && method === "POST") {
      const body = JSON.parse(String(init?.body)) as { name: string; description: string | null };
      const newRole = {
        id: Math.max(0, ...roles.map(({ id }) => id)) + 1,
        name: body.name,
        description: body.description,
        userCount: 0,
      };
      roles = [...roles, newRole];
      assignments.set(newRole.id, []);
      return jsonResponse(201, newRole);
    }
    return jsonResponse(404);
  });
  return fetchMock;
}

function getWriteCalls(fetchMock: ReturnType<typeof vi.spyOn>) {
  const calls = fetchMock.mock.calls as unknown as Array<
    [RequestInfo | URL, RequestInit | undefined]
  >;
  return calls.filter(([, init]) => ["PUT", "DELETE", "POST"].includes(init?.method ?? ""));
}

async function enterPermissionEdit() {
  fireEvent.click(await screen.findByRole("button", { name: "Editar" }));
  expect(await screen.findByRole("button", { name: "Cancelar" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Guardar" })).toBeInTheDocument();
}

afterEach(() => {
  clearSession();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("RolesPage actions", () => {
  it("shows role creation only when ROLE_CREATE is present", async () => {
    authenticateWith(READ_PERMISSIONS);
    createRoleMatrixFetch();
    renderRolesPage();
    expect(
      await screen.findByRole("table", { name: "Matriz de permisos por rol" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Crear rol" })).not.toBeInTheDocument();
  });

  it("requires explicit acknowledgment before creating and creates a role without permissions", async () => {
    authenticateWith(ALL_PERMISSIONS);
    const fetchMock = createRoleMatrixFetch({ initialRoles: [], initialAssignments: {} });
    renderRolesPage();

    fireEvent.click(await screen.findByRole("button", { name: "Crear rol" }));
    const dialog = await screen.findByRole("dialog", { name: "Crear rol" });
    const createButton = within(dialog).getByRole("button", { name: "Crear rol" });
    expect(createButton).toBeDisabled();

    fireEvent.change(within(dialog).getByRole("textbox", { name: "Nombre" }), {
      target: { value: "AUDITOR" },
    });
    fireEvent.change(within(dialog).getByRole("textbox", { name: "Descripción" }), {
      target: { value: "Revisión de datos" },
    });
    expect(createButton).toBeDisabled();
    fireEvent.click(
      within(dialog).getByRole("checkbox", {
        name: "Entiendo el impacto y sé lo que estoy haciendo",
      }),
    );
    fireEvent.click(createButton);

    expect(await screen.findByRole("heading", { name: "AUDITOR" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "AUDITOR" }).parentElement).toHaveTextContent(
      "Revisión de datos",
    );
    await waitFor(() =>
      expect(
        fetchMock.mock.calls.some((call) => {
          const [input, init] = call as [RequestInfo | URL, RequestInit | undefined];
          return (
            String(input).includes("/roles/1/permissions") && (init?.method ?? "GET") === "GET"
          );
        }),
      ).toBe(true),
    );
    const matrix = await screen.findByRole("table", { name: "Matriz de permisos por rol" });
    expect(
      within(matrix)
        .getAllByRole("checkbox")
        .filter((checkbox) => (checkbox as HTMLInputElement).checked),
    ).toHaveLength(0);
    const postCall = getWriteCalls(fetchMock).find(([, init]) => init?.method === "POST");
    expect(postCall).toBeDefined();
    expect(JSON.parse(String(postCall?.[1]?.body))).toEqual({
      name: "AUDITOR",
      description: "Revisión de datos",
    });
    expect(screen.getByRole("heading", { name: "Matriz de permisos" })).toBeInTheDocument();
  });

  it("shows the duplicate-name conflict from the API", async () => {
    authenticateWith(ALL_PERMISSIONS);
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = new URL(String(input));
      if (url.pathname === "/roles" && (init?.method ?? "GET") === "GET") {
        return jsonResponse(200, pageResponse([]));
      }
      if (url.pathname === "/roles" && init?.method === "POST") return jsonResponse(409);
      return jsonResponse(200, []);
    });
    renderRolesPage();
    fireEvent.click(await screen.findByRole("button", { name: "Crear rol" }));
    const dialog = await screen.findByRole("dialog", { name: "Crear rol" });
    fireEvent.change(within(dialog).getByRole("textbox", { name: "Nombre" }), {
      target: { value: "AUDITOR" },
    });
    fireEvent.click(
      within(dialog).getByRole("checkbox", {
        name: "Entiendo el impacto y sé lo que estoy haciendo",
      }),
    );
    fireEvent.click(within(dialog).getByRole("button", { name: "Crear rol" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Ya existe un rol con ese nombre. Elige otro nombre.",
    );
    expect(getWriteCalls(fetchMock).some(([, init]) => init?.method === "POST")).toBe(true);
  });

  it("cancels role creation without calling the API", async () => {
    authenticateWith(ALL_PERMISSIONS);
    const fetchMock = createRoleMatrixFetch({ initialRoles: [], initialAssignments: {} });
    renderRolesPage();
    fireEvent.click(await screen.findByRole("button", { name: "Crear rol" }));
    const dialog = await screen.findByRole("dialog", { name: "Crear rol" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancelar" }));
    expect(getWriteCalls(fetchMock)).toHaveLength(0);
  });

  it("shows one matrix edit button and confirms before discarding without API writes", async () => {
    authenticateWith(EDIT_PERMISSIONS);
    const fetchMock = createRoleMatrixFetch();
    renderRolesPage();
    const matrix = await screen.findByRole("table", { name: "Matriz de permisos por rol" });
    expect(screen.getAllByRole("button", { name: "Editar" })).toHaveLength(1);
    expect(
      within(screen.getByRole("columnheader", { name: "Administrador" })).queryByRole("button"),
    ).toBeNull();
    await enterPermissionEdit();
    fireEvent.click(
      within(matrix).getByRole("checkbox", { name: "Crear usuarios para Voluntario" }),
    );

    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    const dialog = await screen.findByRole("dialog", { name: "Descartar borrador" });
    expect(within(dialog).getByRole("button", { name: "Descartar cambios" })).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "Seguir editando" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(
      within(matrix).getByRole("checkbox", { name: "Crear usuarios para Voluntario" }),
    ).toBeChecked();
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    fireEvent.click(
      within(await screen.findByRole("dialog", { name: "Descartar borrador" })).getByRole(
        "button",
        { name: "Descartar cambios" },
      ),
    );
    expect(
      within(matrix).getByRole("checkbox", { name: "Crear usuarios para Voluntario" }),
    ).not.toBeChecked();
    expect(getWriteCalls(fetchMock)).toHaveLength(0);
  });

  it("keeps a full-matrix draft, highlights changes, and never enables Administrador", async () => {
    authenticateWith(EDIT_PERMISSIONS);
    const fetchMock = createRoleMatrixFetch();
    renderRolesPage();
    await screen.findByRole("table", { name: "Matriz de permisos por rol" });
    await enterPermissionEdit();

    const matrix = screen.getByRole("table", { name: "Matriz de permisos por rol" });
    const adminCells = [
      within(matrix).getByRole("checkbox", { name: "Crear usuarios para Administrador" }),
      within(matrix).getByRole("checkbox", { name: "Consultar usuarios para Administrador" }),
    ];
    expect(adminCells.every((checkbox) => (checkbox as HTMLInputElement).disabled)).toBe(true);
    expect(
      within(screen.getByRole("columnheader", { name: "Administrador" })).queryByRole("button"),
    ).toBeNull();
    expect(screen.queryByRole("button", { name: "Editar" })).not.toBeInTheDocument();

    const grantCheckbox = within(matrix).getByRole("checkbox", {
      name: "Crear usuarios para Voluntario",
    });
    const revokeCheckbox = within(matrix).getByRole("checkbox", {
      name: "Consultar usuarios para Voluntario",
    });
    fireEvent.click(grantCheckbox);
    fireEvent.click(revokeCheckbox);
    expect(grantCheckbox).toBeChecked();
    expect(revokeCheckbox).not.toBeChecked();
    expect(grantCheckbox.closest('[role="cell"]')).toHaveClass("bg-brand-50");
    expect(revokeCheckbox.closest('[role="cell"]')).toHaveClass("bg-brand-50");

    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    fireEvent.click(
      within(await screen.findByRole("dialog", { name: "Descartar borrador" })).getByRole(
        "button",
        { name: "Descartar cambios" },
      ),
    );
    expect(grantCheckbox).not.toBeChecked();
    expect(revokeCheckbox).toBeChecked();
    expect(getWriteCalls(fetchMock)).toHaveLength(0);
  });

  it("does not enable matrix editing without ROLE_PERMISSION_UPDATE", async () => {
    authenticateWith(READ_PERMISSIONS);
    const fetchMock = createRoleMatrixFetch();
    renderRolesPage();
    await screen.findByRole("table", { name: "Matriz de permisos por rol" });
    expect(screen.queryByRole("button", { name: "Editar" })).not.toBeInTheDocument();
    const matrix = screen.getByRole("table", { name: "Matriz de permisos por rol" });
    expect(
      within(matrix).getByRole("checkbox", { name: "Crear usuarios para Voluntario" }),
    ).toBeDisabled();
    expect(getWriteCalls(fetchMock)).toHaveLength(0);
  });

  it("requires session-impact acknowledgment and saves several roles in one request", async () => {
    authenticateWith(EDIT_PERMISSIONS);
    const fetchMock = createRoleMatrixFetch();
    const { router } = renderRolesPage(true);
    await screen.findByRole("table", { name: "Matriz de permisos por rol" });
    await enterPermissionEdit();
    const matrix = screen.getByRole("table", { name: "Matriz de permisos por rol" });
    fireEvent.click(
      within(matrix).getByRole("checkbox", { name: "Crear usuarios para Voluntario" }),
    );
    fireEvent.click(
      within(matrix).getByRole("checkbox", { name: "Consultar usuarios para Voluntario" }),
    );
    fireEvent.click(
      within(matrix).getByRole("checkbox", { name: "Crear usuarios para Coordinador" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));

    const dialog = await screen.findByRole("dialog", {
      name: "Confirmar cambios de permisos",
    });
    expect(
      within(dialog).getByText("Se modificarán 2 roles y 3 permisos en total."),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(/se revocarán las sesiones de todos los usuarios/i),
    ).toBeInTheDocument();
    const acknowledge = within(dialog).getByRole("checkbox", {
      name: "Entiendo y acepto que se cerrarán todas las sesiones.",
    });
    const confirmButton = within(dialog).getByRole("button", { name: "Confirmar y guardar" });
    expect(acknowledge).not.toBeChecked();
    expect(confirmButton).toBeDisabled();
    expect(getWriteCalls(fetchMock)).toHaveLength(0);
    fireEvent.click(acknowledge);
    expect(confirmButton).toBeEnabled();
    fireEvent.click(confirmButton);

    await waitFor(() => expect(getWriteCalls(fetchMock)).toHaveLength(1));
    const [input, init] = getWriteCalls(fetchMock)[0];
    expect(new URL(String(input)).pathname).toBe("/roles/permissions");
    expect(init?.method).toBe("PUT");
    expect(JSON.parse(String(init?.body))).toEqual({
      roles: [
        { roleId: 2, permissionIds: [10] },
        { roleId: 3, permissionIds: [] },
      ],
    });
    expect(getCurrentUser()).toBeNull();
    expect(await screen.findByRole("heading", { name: "Iniciar sesión" })).toBeInTheDocument();
    expect(screen.getByText(/Se actualizaron los permisos de 2 roles/)).toBeInTheDocument();
    await waitFor(() => expect(router?.state.location.pathname).toBe("/login"));
  });

  it("does not send a request when the full-matrix draft has no changes", async () => {
    authenticateWith(EDIT_PERMISSIONS);
    const fetchMock = createRoleMatrixFetch();
    renderRolesPage();
    await screen.findByRole("table", { name: "Matriz de permisos por rol" });
    await enterPermissionEdit();

    expect(screen.getByRole("button", { name: "Guardar" })).toBeDisabled();
    expect(getWriteCalls(fetchMock)).toHaveLength(0);
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    fireEvent.click(
      within(await screen.findByRole("dialog", { name: "Descartar borrador" })).getByRole(
        "button",
        { name: "Descartar cambios" },
      ),
    );
    expect(getWriteCalls(fetchMock)).toHaveLength(0);
  });

  it("keeps the draft available after a failed atomic batch request", async () => {
    authenticateWith(EDIT_PERMISSIONS);
    const fetchMock = createRoleMatrixFetch({ failBatch: true });
    renderRolesPage();
    await screen.findByRole("table", { name: "Matriz de permisos por rol" });
    await enterPermissionEdit();
    const matrix = screen.getByRole("table", { name: "Matriz de permisos por rol" });
    fireEvent.click(
      within(matrix).getByRole("checkbox", { name: "Crear usuarios para Voluntario" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));
    const dialog = await screen.findByRole("dialog", { name: "Confirmar cambios de permisos" });
    fireEvent.click(
      within(dialog).getByRole("checkbox", {
        name: "Entiendo y acepto que se cerrarán todas las sesiones.",
      }),
    );
    fireEvent.click(within(dialog).getByRole("button", { name: "Confirmar y guardar" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "No se ha podido completar la operación.",
    );
    expect(
      within(matrix).getByRole("checkbox", { name: "Crear usuarios para Voluntario" }),
    ).toBeChecked();
    expect(getWriteCalls(fetchMock)).toHaveLength(1);
  });
});
