import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { routeTree } from "../routeTree.gen";
import { request } from "../shared/api/client";
import { clearSession, getCurrentUser, startSession } from "../shared/api/session";
import { PERMISSIONS } from "../shared/permissions/permissions";

const AUTHENTICATED_SESSION = {
  accessToken: "valid-token",
  expiresIn: 900,
  user: {
    id: 1,
    email: "admin@bancosol.com",
    firstName: "María",
    surname: "García",
    roles: ["ADMIN"],
    permissions: ["USER_CREATE"],
    mustChangePassword: false,
  },
};

function jsonResponse(status: number, body?: unknown) {
  return new Response(body === undefined ? null : JSON.stringify(body), { status });
}

function renderApp(initialPath = "/") {
  const testRouter = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: [initialPath] }),
  });
  return render(<RouterProvider router={testRouter} />);
}

describe("plantilla base y sesión", () => {
  beforeEach(() => {
    startSession(AUTHENTICATED_SESSION);
  });

  afterEach(() => {
    clearSession();
    vi.restoreAllMocks();
  });

  it("muestra la página de inicio dentro del layout con la navegación principal", async () => {
    renderApp("/");

    expect(await screen.findByRole("heading", { name: "Inicio" })).toBeInTheDocument();
    const navigation = screen.getByRole("complementary", { name: "Navegación principal" });
    expect(navigation).toHaveTextContent("BANCOSOL");
    expect(screen.getByRole("link", { name: "Inicio" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Tiendas" })).toBeDisabled();
  });

  it("pliega la barra lateral", async () => {
    const user = userEvent.setup();
    renderApp("/");

    await user.click(await screen.findByRole("button", { name: "Ocultar barra lateral" }));

    expect(screen.getByRole("complementary", { name: "Navegación principal" })).toHaveAttribute(
      "data-collapsed",
      "true",
    );
    expect(screen.getByRole("button", { name: "Mostrar barra lateral" })).toBeInTheDocument();
  });

  it("redirige al inicio de sesión cuando no hay sesión activa ni cookie válida", async () => {
    clearSession();
    vi.spyOn(globalThis, "fetch").mockResolvedValue(jsonResponse(401));

    renderApp("/");

    expect(await screen.findByRole("heading", { name: "Iniciar sesión" })).toBeInTheDocument();
    expect(
      screen.queryByRole("complementary", { name: "Navegación principal" }),
    ).not.toBeInTheDocument();
  });

  it("cierra sesión desde la barra superior y redirige a iniciar sesión", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
      if (String(input).endsWith("/auth/logout")) {
        return Promise.resolve(jsonResponse(204));
      }
      return Promise.resolve(jsonResponse(401));
    });
    const user = userEvent.setup();

    renderApp("/");

    await screen.findByRole("heading", { name: "Inicio" });
    await user.click(screen.getByRole("button", { name: /María García/i }));
    await user.click(screen.getByRole("menuitem", { name: "Cerrar sesión" }));

    expect(await screen.findByRole("heading", { name: "Iniciar sesión" })).toBeInTheDocument();
    expect(getCurrentUser()).toBeNull();
    expect(fetchMock.mock.calls.some(([url]) => String(url).endsWith("/auth/logout"))).toBe(true);
  });

  it("oculta Tipos de campaña en la barra lateral y en Ctrl+K si faltan sus permisos aunque el rol sea ADMIN", async () => {
    const user = userEvent.setup();
    renderApp("/");

    await screen.findByRole("heading", { name: "Inicio" });
    expect(screen.queryByRole("link", { name: "Tipos de campaña" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Buscar/i }));
    expect(screen.queryByRole("button", { name: "Tipos de campaña" })).not.toBeInTheDocument();
  });

  it("muestra Tipos de campaña en la barra lateral si el usuario tiene cualquiera de sus permisos", async () => {
    startSession({
      ...AUTHENTICATED_SESSION,
      user: {
        ...AUTHENTICATED_SESSION.user,
        roles: ["COORDINATOR"],
        permissions: [PERMISSIONS.CAMPAIGN_TYPE_CREATE],
      },
    });
    renderApp("/");

    await screen.findByRole("heading", { name: "Inicio" });
    expect(screen.getByRole("link", { name: "Tipos de campaña" })).toBeInTheDocument();
  });

  it("bloquea el acceso directo por URL sin permisos sin lanzar peticiones a la API", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch");
    renderApp("/campaign-types");

    expect(await screen.findByText("Sin permisos de acceso")).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("muestra un toast de error global ante un 403 normalizado sin consultar /permissions", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      jsonResponse(403, {
        status: 403,
        code: "MISSING_PERMISSION",
        requiredPermission: PERMISSIONS.CAMPAIGN_TYPE_CREATE,
      }),
    );

    renderApp("/");
    await screen.findByRole("heading", { name: "Inicio" });

    await act(async () => {
      await expect(request("/campaign-types", { method: "POST" })).rejects.toThrow();
    });

    expect(await screen.findByRole("alert")).toHaveTextContent("CAMPAIGN_TYPE_CREATE");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    errorSpy.mockRestore();
  });
});
