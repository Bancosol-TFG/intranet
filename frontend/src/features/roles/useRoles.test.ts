import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { createElement } from "react";
import type { PropsWithChildren } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Role } from "./rolesTypes";
import { useAssignRolePermission, useCreateRole, useRolePermissions, useRoles } from "./useRoles";

function jsonResponse(status: number, body?: unknown) {
  return new Response(body === undefined ? null : JSON.stringify(body), { status });
}

function pageResponse(content: unknown[], totalPages = 1) {
  return {
    content,
    page: { size: 100, number: 0, totalElements: content.length, totalPages },
  };
}

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  function Wrapper({ children }: PropsWithChildren) {
    return createElement(QueryClientProvider, { client: queryClient }, children);
  }
  return { queryClient, Wrapper };
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("role hooks", () => {
  it("loads all roles and refetches them after creating a role", async () => {
    const role = { id: 1, name: "Admin", description: null, userCount: 0 };
    let roles: Role[] = [role];
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation((_input, init) => {
      if (init?.method === "POST") {
        roles = [...roles, { id: 2, name: "Editor", description: "Edición", userCount: 0 }];
        return Promise.resolve(jsonResponse(201, roles[1]));
      }
      return Promise.resolve(jsonResponse(200, pageResponse(roles)));
    });
    const { Wrapper } = createWrapper();
    const { result } = renderHook(() => ({ roles: useRoles(), createRole: useCreateRole() }), {
      wrapper: Wrapper,
    });

    await waitFor(() => expect(result.current.roles.data).toEqual([role]));
    await result.current.createRole.mutateAsync({ name: "Editor", description: "Edición" });
    await waitFor(() => expect(result.current.roles.data).toHaveLength(2));
    expect(fetchMock.mock.calls.filter(([, init]) => init?.method !== "POST")).toHaveLength(2);
  });

  it("invalidates the selected role assignments after assigning a permission", async () => {
    const permission = { id: 9, name: "ROLE_CREATE", description: "Crear roles" };
    let assignedPermissions: (typeof permission)[] = [];
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation((input, init) => {
      const url = new URL(String(input));
      if (init?.method === "PUT") {
        assignedPermissions = [permission];
        return Promise.resolve(jsonResponse(204));
      }
      if (url.pathname === "/roles/1/permissions") {
        return Promise.resolve(jsonResponse(200, assignedPermissions));
      }
      return Promise.resolve(jsonResponse(200, pageResponse([])));
    });
    const { Wrapper } = createWrapper();
    const { result } = renderHook(
      () => ({
        permissions: useRolePermissions(1),
        assignPermission: useAssignRolePermission(),
      }),
      { wrapper: Wrapper },
    );

    await waitFor(() => expect(result.current.permissions.data).toEqual([]));
    await result.current.assignPermission.mutateAsync({ roleId: 1, permissionId: 9 });
    await waitFor(() => expect(result.current.permissions.data).toEqual([permission]));
    expect(
      fetchMock.mock.calls.filter(([url]) => String(url).endsWith("/roles/1/permissions")),
    ).toHaveLength(2);
  });

  it("can disable role queries", () => {
    const fetchMock = vi.spyOn(globalThis, "fetch");
    const { Wrapper } = createWrapper();

    const { result } = renderHook(() => useRoles(false), { wrapper: Wrapper });

    expect(result.current.fetchStatus).toBe("idle");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
