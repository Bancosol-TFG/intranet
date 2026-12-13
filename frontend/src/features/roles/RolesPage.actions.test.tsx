import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { PropsWithChildren } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { clearSession, startSession } from "../../shared/api/session";
import { RolesPage } from "./RolesPage";
import type { Role } from "./rolesTypes";

const ADMIN_ROLE = {
  id: 1,
  name: "ADMIN",
  description: "Administración",
  userCount: 1,
};
const VOLUNTEER_ROLE = {
  id: 2,
  name: "VOLUNTEER",
  description: "Voluntariado",
  userCount: 2,
};
const PERMISSIONS = [
  { id: 10, name: "USER_CREATE", description: "Crear usuarios" },
  { id: 11, name: "USER_LIST", description: "Consultar usuarios" },
];
const READ_PERMISSIONS = ["ROLE_LIST", "PERMISSION_LIST", "ROLE_PERMISSION_LIST"];
const EDIT_PERMISSIONS = [...READ_PERMISSIONS, "ROLE_PERMISSION_ASSIGN", "ROLE_PERMISSION_REVOKE"];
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

function renderRolesPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  function Wrapper({ children }: PropsWithChildren) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  }
  return render(<RolesPage />, { wrapper: Wrapper });
}

function createRoleMatrixFetch({
  initialRoles = [ADMIN_ROLE, VOLUNTEER_ROLE],
  initialAssignments = { 1: [10, 11], 2: [11] } as Record<number, number[]>,
  failRevoke = false,
}: {
  initialRoles?: Role[];
  initialAssignments?: Record<number, number[]>;
  failRevoke?: boolean;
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
    const permissionsMatch = url.pathname.match(/^\/roles\/(\d+)\/permissions$/);
    if (permissionsMatch && method === "GET") {
      const permissionIds = assignments.get(Number(permissionsMatch[1])) ?? [];
      return jsonResponse(
        200,
        PERMISSIONS.filter((permission) => permissionIds.includes(permission.id)),
      );
    }
    const assignmentMatch = url.pathname.match(/^\/roles\/(\d+)\/permissions\/(\d+)$/);
    if (assignmentMatch && method === "PUT") {
      const roleId = Number(assignmentMatch[1]);
      const permissionId = Number(assignmentMatch[2]);
      assignments.set(roleId, [...(assignments.get(roleId) ?? []), permissionId]);
      return jsonResponse(204);
    }
    if (assignmentMatch && method === "DELETE") {
      if (failRevoke) return jsonResponse(500);
      const roleId = Number(assignmentMatch[1]);
      const permissionId = Number(assignmentMatch[2]);
      assignments.set(
        roleId,
        (assignments.get(roleId) ?? []).filter((id) => id !== permissionId),
      );
      return jsonResponse(204);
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
  const dialog = await screen.findByRole("dialog", { name: "Editar permisos del rol" });
  expect(within(dialog).getByRole("button", { name: "Continuar" })).toBeDisabled();
  fireEvent.click(
    within(dialog).getByRole("checkbox", {
      name: "Sé lo que estoy haciendo y entiendo el impacto",
    }),
  );
  fireEvent.click(within(dialog).getByRole("button", { name: "Continuar" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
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

  it("requires acknowledgment before editing and lets the user cancel without API writes", async () => {
    authenticateWith(EDIT_PERMISSIONS);
    const fetchMock = createRoleMatrixFetch();
    renderRolesPage();
    await screen.findByRole("table", { name: "Matriz de permisos por rol" });

    const volunteerHeader = screen.getByRole("columnheader", { name: /VOLUNTEER/ });
    fireEvent.click(within(volunteerHeader).getByRole("button", { name: "Editar" }));
    const dialog = await screen.findByRole("dialog", { name: "Editar permisos del rol" });
    expect(within(dialog).getByRole("button", { name: "Continuar" })).toBeDisabled();
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancelar" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(getWriteCalls(fetchMock)).toHaveLength(0);
  });

  it("keeps an editable draft, highlights changed cells, and never enables ADMIN", async () => {
    authenticateWith(EDIT_PERMISSIONS);
    const fetchMock = createRoleMatrixFetch();
    renderRolesPage();
    await screen.findByRole("table", { name: "Matriz de permisos por rol" });
    await enterPermissionEdit();

    const matrix = screen.getByRole("table", { name: "Matriz de permisos por rol" });
    const adminCells = [
      within(matrix).getByRole("checkbox", { name: "Crear usuarios para ADMIN" }),
      within(matrix).getByRole("checkbox", { name: "Consultar usuarios para ADMIN" }),
    ];
    expect(adminCells.every((checkbox) => (checkbox as HTMLInputElement).disabled)).toBe(true);
    expect(
      within(screen.getByRole("columnheader", { name: "ADMIN" })).queryByRole("button"),
    ).toBeNull();
    expect(within(matrix).getByRole("button", { name: "Editando" })).toBeInTheDocument();

    const grantCheckbox = within(matrix).getByRole("checkbox", {
      name: "Crear usuarios para VOLUNTEER",
    });
    const revokeCheckbox = within(matrix).getByRole("checkbox", {
      name: "Consultar usuarios para VOLUNTEER",
    });
    fireEvent.click(grantCheckbox);
    fireEvent.click(revokeCheckbox);
    expect(grantCheckbox).toBeChecked();
    expect(revokeCheckbox).not.toBeChecked();
    expect(grantCheckbox.closest("td")).toHaveClass("bg-brand-50");
    expect(revokeCheckbox.closest("td")).toHaveClass("bg-brand-50");

    fireEvent.click(screen.getByRole("button", { name: "Cancelar cambios" }));
    expect(grantCheckbox).not.toBeChecked();
    expect(revokeCheckbox).toBeChecked();
    expect(getWriteCalls(fetchMock)).toHaveLength(0);
  });

  it("limits draft changes to the available mutation permission without trapping the draft", async () => {
    authenticateWith([...READ_PERMISSIONS, "ROLE_PERMISSION_ASSIGN"]);
    const fetchMock = createRoleMatrixFetch();
    renderRolesPage();
    await screen.findByRole("table", { name: "Matriz de permisos por rol" });
    await enterPermissionEdit();

    const matrix = screen.getByRole("table", { name: "Matriz de permisos por rol" });
    const grantCheckbox = within(matrix).getByRole("checkbox", {
      name: "Crear usuarios para VOLUNTEER",
    });
    const revokeCheckbox = within(matrix).getByRole("checkbox", {
      name: "Consultar usuarios para VOLUNTEER",
    });
    expect(revokeCheckbox).toBeDisabled();
    fireEvent.click(grantCheckbox);
    expect(grantCheckbox).toBeChecked();
    expect(grantCheckbox).not.toBeDisabled();
    fireEvent.click(grantCheckbox);
    expect(grantCheckbox).not.toBeChecked();
    expect(getWriteCalls(fetchMock)).toHaveLength(0);
  });

  it("shows a second confirmation and sends only changed PUT and DELETE requests", async () => {
    authenticateWith(EDIT_PERMISSIONS);
    const fetchMock = createRoleMatrixFetch();
    renderRolesPage();
    await screen.findByRole("table", { name: "Matriz de permisos por rol" });
    await enterPermissionEdit();
    const matrix = screen.getByRole("table", { name: "Matriz de permisos por rol" });
    fireEvent.click(
      within(matrix).getByRole("checkbox", { name: "Crear usuarios para VOLUNTEER" }),
    );
    fireEvent.click(
      within(matrix).getByRole("checkbox", { name: "Consultar usuarios para VOLUNTEER" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));

    const dialog = await screen.findByRole("dialog", {
      name: "Confirmar cambios de permisos",
    });
    expect(within(dialog).getByText("Se asignarán (1)")).toBeInTheDocument();
    expect(within(dialog).getByText("Se revocarán (1)")).toBeInTheDocument();
    expect(getWriteCalls(fetchMock)).toHaveLength(0);
    fireEvent.click(within(dialog).getByRole("button", { name: "Confirmar y guardar" }));

    await waitFor(() => expect(getWriteCalls(fetchMock)).toHaveLength(2));
    expect(
      getWriteCalls(fetchMock).map(([input, init]) => [
        new URL(String(input)).pathname,
        init?.method,
      ]),
    ).toEqual([
      ["/roles/2/permissions/10", "PUT"],
      ["/roles/2/permissions/11", "DELETE"],
    ]);
    await waitFor(() => {
      expect(
        within(screen.getByRole("table", { name: "Matriz de permisos por rol" })).getByRole(
          "checkbox",
          { name: "Crear usuarios para VOLUNTEER" },
        ),
      ).toBeChecked();
    });
  });

  it("refreshes the matrix and explains that some changes may have applied after a partial failure", async () => {
    authenticateWith(EDIT_PERMISSIONS);
    const fetchMock = createRoleMatrixFetch({ failRevoke: true });
    renderRolesPage();
    await screen.findByRole("table", { name: "Matriz de permisos por rol" });
    await enterPermissionEdit();
    const matrix = screen.getByRole("table", { name: "Matriz de permisos por rol" });
    fireEvent.click(
      within(matrix).getByRole("checkbox", { name: "Crear usuarios para VOLUNTEER" }),
    );
    fireEvent.click(
      within(matrix).getByRole("checkbox", { name: "Consultar usuarios para VOLUNTEER" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));
    fireEvent.click(
      within(
        await screen.findByRole("dialog", { name: "Confirmar cambios de permisos" }),
      ).getByRole("button", { name: "Confirmar y guardar" }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Algunos permisos podrían haberse aplicado",
    );
    const volunteerCheckbox = within(
      screen.getByRole("table", { name: "Matriz de permisos por rol" }),
    ).getByRole("checkbox", { name: "Crear usuarios para VOLUNTEER" });
    expect(volunteerCheckbox).toBeChecked();
    expect(getWriteCalls(fetchMock).map(([, init]) => init?.method)).toEqual(["PUT", "DELETE"]);
  });
});
