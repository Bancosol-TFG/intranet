import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { routeTree } from "../../routeTree.gen";
import { clearSession, getCurrentUser } from "../../shared/api/session";

function jsonResponse(status: number, body?: unknown) {
  return new Response(body === undefined ? null : JSON.stringify(body), { status });
}

function sessionPayload(mustChangePassword: boolean) {
  return {
    accessToken: "jwt-token",
    expiresIn: 900,
    user: {
      id: 1,
      email: "admin@bancosol.com",
      firstName: "María",
      surname: "García",
      roles: ["Administrador"],
      permissions: ["USER_CREATE"],
      mustChangePassword,
    },
  };
}

function renderLogin() {
  const testRouter = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: ["/login"] }),
  });
  return render(<RouterProvider router={testRouter} />);
}

describe("LoginPage", () => {
  beforeEach(() => {
    clearSession();
  });

  afterEach(() => {
    clearSession();
    vi.restoreAllMocks();
  });

  it("inicia sesión con credenciales válidas y navega al inicio", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
      if (String(input).endsWith("/auth/login")) {
        return Promise.resolve(jsonResponse(200, sessionPayload(false)));
      }
      return Promise.resolve(jsonResponse(401));
    });
    const user = userEvent.setup();

    renderLogin();

    await user.type(await screen.findByLabelText(/Correo electrónico/i), "admin@bancosol.com");
    await user.type(screen.getByLabelText(/^Contraseña/i), "contrasena-valida");
    await user.click(screen.getByRole("button", { name: "Entrar" }));

    expect(await screen.findByRole("heading", { name: "Inicio" })).toBeInTheDocument();
    expect(getCurrentUser()?.email).toBe("admin@bancosol.com");
    const loginCall = fetchMock.mock.calls.find(([url]) => String(url).endsWith("/auth/login"));
    expect(loginCall).toBeDefined();
    expect(JSON.parse(String(loginCall?.[1]?.body))).toEqual({
      email: "admin@bancosol.com",
      password: "contrasena-valida",
      client: "WEB",
    });
  });

  it("muestra un error cuando las credenciales son incorrectas", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(jsonResponse(401));
    const user = userEvent.setup();

    renderLogin();

    await user.type(await screen.findByLabelText(/Correo electrónico/i), "admin@bancosol.com");
    await user.type(screen.getByLabelText(/^Contraseña/i), "incorrecta");
    await user.click(screen.getByRole("button", { name: "Entrar" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "El correo o la contraseña no son correctos.",
    );
    expect(getCurrentUser()).toBeNull();
  });

  it("redirige al cambio de contraseña si el usuario tiene contraseña temporal", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation((input) =>
      Promise.resolve(
        String(input).endsWith("/auth/login")
          ? jsonResponse(200, sessionPayload(true))
          : jsonResponse(401),
      ),
    );
    const user = userEvent.setup();

    renderLogin();

    await user.type(await screen.findByLabelText(/Correo electrónico/i), "admin@bancosol.com");
    await user.type(screen.getByLabelText(/^Contraseña/i), "admin");
    await user.click(screen.getByRole("button", { name: "Entrar" }));

    expect(await screen.findByRole("heading", { name: "Cambiar contraseña" })).toBeInTheDocument();
  });

  it("permite alternar la visibilidad de la contraseña", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(jsonResponse(401));
    const user = userEvent.setup();

    renderLogin();

    const passwordInput = await screen.findByLabelText(/^Contraseña/i);
    expect(passwordInput).toHaveAttribute("type", "password");

    await user.click(screen.getByRole("button", { name: "Mostrar contraseña" }));
    expect(passwordInput).toHaveAttribute("type", "text");

    await user.click(screen.getByRole("button", { name: "Ocultar contraseña" }));
    expect(passwordInput).toHaveAttribute("type", "password");
  });
});
