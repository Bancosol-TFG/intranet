import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../../shared/api/client";
import { rolesApi } from "./rolesApi";

function jsonResponse(status: number, body?: unknown) {
  return new Response(body === undefined ? null : JSON.stringify(body), { status });
}

function pageResponse(content: unknown[], number: number, totalPages: number) {
  return {
    content,
    page: { size: 100, number, totalElements: totalPages * 100, totalPages },
  };
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("rolesApi", () => {
  it("requests role pages using the required page size and ordering", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(jsonResponse(200, pageResponse([], 2, 3)));

    await rolesApi.list({ page: 2 });

    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:8080/roles?page=2&size=100&sort=name%2Casc",
      expect.objectContaining({ credentials: "include" }),
    );
  });

  it("loads every page advertised by the first response", async () => {
    const rolesByPage = [
      [{ id: 1, name: "Admin", description: null, userCount: 2 }],
      [{ id: 2, name: "Editor", description: "Edición", userCount: 1 }],
      [{ id: 3, name: "Viewer", description: "Lectura", userCount: 0 }],
    ];
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
      const page = Number(new URL(String(input)).searchParams.get("page"));
      return Promise.resolve(jsonResponse(200, pageResponse(rolesByPage[page], page, 3)));
    });

    await expect(rolesApi.listAll()).resolves.toEqual(rolesByPage.flat());
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(
      fetchMock.mock.calls.map(([url]) => new URL(String(url)).searchParams.get("page")),
    ).toEqual(["0", "1", "2"]);
  });

  it("sends the create payload and uses the existing permission routes", async () => {
    const role = { id: 1, name: "Admin", description: "Administración", userCount: 0 };
    const permission = { id: 4, name: "ROLE_LIST", description: "Listar roles" };
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(jsonResponse(201, role))
      .mockResolvedValueOnce(jsonResponse(200, [permission]))
      .mockResolvedValueOnce(jsonResponse(200, [permission]))
      .mockResolvedValueOnce(jsonResponse(204))
      .mockResolvedValueOnce(jsonResponse(204));

    await expect(
      rolesApi.create({ name: "Admin", description: "Administración" }),
    ).resolves.toEqual(role);
    await expect(rolesApi.listPermissionCatalog()).resolves.toEqual([permission]);
    await expect(rolesApi.listPermissions(1)).resolves.toEqual([permission]);
    await expect(rolesApi.assignPermission(1, 4)).resolves.toBeUndefined();
    await expect(rolesApi.revokePermission(1, 4)).resolves.toBeUndefined();

    expect(fetchMock.mock.calls.map(([url, init]) => [String(url), init?.method ?? "GET"])).toEqual(
      [
        ["http://localhost:8080/roles", "POST"],
        ["http://localhost:8080/permissions", "GET"],
        ["http://localhost:8080/roles/1/permissions", "GET"],
        ["http://localhost:8080/roles/1/permissions/4", "PUT"],
        ["http://localhost:8080/roles/1/permissions/4", "DELETE"],
      ],
    );
    expect(fetchMock.mock.calls[0]?.[1]?.body).toBe(
      JSON.stringify({ name: "Admin", description: "Administración" }),
    );
  });

  it("preserves API errors and the shared client message", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(jsonResponse(403));

    await expect(rolesApi.listPermissions(1)).rejects.toMatchObject({
      name: "ApiError",
      status: 403,
      message: "No tienes permisos para realizar esta acción.",
    } satisfies Partial<ApiError>);
  });
});
