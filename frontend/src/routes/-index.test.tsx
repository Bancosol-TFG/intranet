import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { routeTree } from "../routeTree.gen";
import { clearSession, getCurrentUser, startSession } from "../shared/api/session";

const AUTHENTICATED_SESSION = {
  accessToken: "valid-token",
  expiresIn: 900,
  user: {
    id: 1,
    email: "admin@bancosol.com",
    firstName: "María",
    surname: "García",
    roles: ["Administrador"],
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
});
