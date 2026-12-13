import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { routeTree } from "../../routeTree.gen";
import { clearSession, getCurrentUser, startSession } from "../../shared/api/session";

const TEMPORARY_SESSION = {
  accessToken: "temp-jwt",
  expiresIn: 900,
  user: {
    id: 1,
    email: "admin@bancosol.com",
    firstName: "María",
    surname: "García",
    roles: ["Administrador"],
    permissions: ["USER_CREATE"],
    mustChangePassword: true,
  },
};

function jsonResponse(status: number, body?: unknown) {
  return new Response(body === undefined ? null : JSON.stringify(body), { status });
}

function renderChangePassword() {
  const testRouter = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: ["/change-password"] }),
  });
  return render(<RouterProvider router={testRouter} />);
}

describe("ChangePasswordPage", () => {
  beforeEach(() => {
    startSession(TEMPORARY_SESSION);
  });

  afterEach(() => {
    clearSession();
    vi.restoreAllMocks();
  });

  it("valida que las contraseñas nuevas coincidan antes de llamar a la API", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch");
    const user = userEvent.setup();

    renderChangePassword();

    await user.type(await screen.findByLabelText(/Contraseña actual/i), "admin");
    await user.type(screen.getByLabelText(/^Nueva contraseña/i), "nueva-clave-123");
    await user.type(screen.getByLabelText(/Repetir nueva contraseña/i), "otra-clave-123");
    await user.click(screen.getByRole("button", { name: "Guardar contraseña" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Las contraseñas nuevas no coinciden.",
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("cambia la contraseña, limpia la sesión y redirige al inicio de sesión", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
      if (String(input).endsWith("/auth/change-password")) {
        return Promise.resolve(jsonResponse(204));
      }
      return Promise.resolve(jsonResponse(401));
    });
    const user = userEvent.setup();

    renderChangePassword();

    await user.type(await screen.findByLabelText(/Contraseña actual/i), "admin");
    await user.type(screen.getByLabelText(/^Nueva contraseña/i), "nueva-clave-123");
    await user.type(screen.getByLabelText(/Repetir nueva contraseña/i), "nueva-clave-123");
    await user.click(screen.getByRole("button", { name: "Guardar contraseña" }));

    expect(await screen.findByRole("heading", { name: "Iniciar sesión" })).toBeInTheDocument();
    expect(getCurrentUser()).toBeNull();
    expect(
      fetchMock.mock.calls.some(([input]) => String(input).endsWith("/auth/change-password")),
    ).toBe(true);
  });

  it("muestra un error cuando la contraseña actual es incorrecta", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(jsonResponse(400));
    const user = userEvent.setup();

    renderChangePassword();

    await user.type(await screen.findByLabelText(/Contraseña actual/i), "equivocada");
    await user.type(screen.getByLabelText(/^Nueva contraseña/i), "nueva-clave-123");
    await user.type(screen.getByLabelText(/Repetir nueva contraseña/i), "nueva-clave-123");
    await user.click(screen.getByRole("button", { name: "Guardar contraseña" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "La contraseña actual no es correcta o la nueva no cumple los requisitos.",
    );
  });
});
