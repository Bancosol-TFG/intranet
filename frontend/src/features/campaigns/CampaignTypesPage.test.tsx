import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { routeTree } from "../../routeTree.gen";
import { clearSession, startSession } from "../../shared/api/session";
import type { CampaignType } from "./campaignTypesApi";

const ALL_CAMPAIGN_TYPE_PERMISSIONS = [
  "CAMPAIGN_TYPE_LIST",
  "CAMPAIGN_TYPE_READ",
  "CAMPAIGN_TYPE_CREATE",
  "CAMPAIGN_TYPE_UPDATE",
  "CAMPAIGN_TYPE_DELETE",
];

function jsonResponse(status: number, body?: unknown) {
  return new Response(body === undefined ? null : JSON.stringify(body), { status });
}

function pageResponse(items: CampaignType[], page = 0, size = 10, totalElements = items.length) {
  return {
    content: items,
    page: {
      size,
      number: page,
      totalElements,
      totalPages: Math.max(1, Math.ceil(totalElements / size)),
    },
  };
}

function authenticateWith(permissions: string[], role = "Administrador") {
  startSession({
    accessToken: "jwt-token",
    expiresIn: 900,
    user: {
      id: 1,
      email: "admin@bancosol.com",
      firstName: "María",
      surname: "García",
      roles: [role],
      permissions,
      mustChangePassword: false,
    },
  });
}

function renderCampaignTypes() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  const testRouter = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: ["/campaign-types"] }),
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={testRouter} />
    </QueryClientProvider>,
  );
}

describe("CampaignTypesPage", () => {
  beforeEach(() => {
    clearSession();
  });

  afterEach(() => {
    clearSession();
    vi.restoreAllMocks();
  });

  it("lista los tipos de campaña y permite buscar por nombre", async () => {
    authenticateWith(ALL_CAMPAIGN_TYPE_PERMISSIONS);
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
      const url = new URL(String(input));
      const search = url.searchParams.get("name");
      if (search === "Gran") {
        return Promise.resolve(jsonResponse(200, pageResponse([{ id: 1, name: "Gran Recogida" }])));
      }
      return Promise.resolve(
        jsonResponse(
          200,
          pageResponse([
            { id: 1, name: "Gran Recogida" },
            { id: 2, name: "Operación Kilo" },
          ]),
        ),
      );
    });
    const user = userEvent.setup();

    renderCampaignTypes();

    expect(await screen.findByText("Gran Recogida")).toBeInTheDocument();
    expect(screen.getByText("Operación Kilo")).toBeInTheDocument();

    await user.type(screen.getByPlaceholderText("Buscar en tipos de campaña…"), "Gran");

    await waitFor(() => {
      expect(screen.queryByText("Operación Kilo")).not.toBeInTheDocument();
    });
    expect(screen.getByText("Gran Recogida")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/campaign-types?name=Gran&page=0&size=10&sort=name%2Casc"),
      expect.objectContaining({ credentials: "include" }),
    );
  });

  it("crea un tipo de campaña y valida duplicados y campo vacío", async () => {
    authenticateWith(ALL_CAMPAIGN_TYPE_PERMISSIONS);
    let types: CampaignType[] = [{ id: 1, name: "Gran Recogida" }];
    vi.spyOn(globalThis, "fetch").mockImplementation((_input, init) => {
      const method = init?.method ?? "GET";
      if (method === "POST") {
        const body = JSON.parse(String(init?.body)) as { name: string };
        if (types.some((item) => item.name === body.name)) {
          return Promise.resolve(jsonResponse(409));
        }
        const created = { id: 2, name: body.name };
        types = [...types, created];
        return Promise.resolve(jsonResponse(201, created));
      }
      return Promise.resolve(jsonResponse(200, pageResponse(types)));
    });
    const user = userEvent.setup();

    renderCampaignTypes();

    await screen.findByText("Gran Recogida");
    await user.click(screen.getByRole("button", { name: "Añadir" }));
    await user.click(screen.getByRole("button", { name: "Crear" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("El nombre es obligatorio.");

    await user.type(screen.getByLabelText(/Nombre/i), "Gran Recogida");
    await user.click(screen.getByRole("button", { name: "Crear" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Ya existe un tipo de campaña con ese nombre.",
    );

    const input = screen.getByLabelText(/Nombre/i);
    await user.clear(input);
    await user.type(input, "Primavera");
    await user.click(screen.getByRole("button", { name: "Crear" }));

    expect(await screen.findByText("Primavera")).toBeInTheDocument();
  });

  it("edita un tipo de campaña existente", async () => {
    authenticateWith(ALL_CAMPAIGN_TYPE_PERMISSIONS);
    let types: CampaignType[] = [{ id: 1, name: "Gran Recogida" }];
    vi.spyOn(globalThis, "fetch").mockImplementation((_input, init) => {
      const method = init?.method ?? "GET";
      if (method === "PUT") {
        const body = JSON.parse(String(init?.body)) as { name: string };
        types = [{ id: 1, name: body.name }];
        return Promise.resolve(jsonResponse(200, types[0]));
      }
      return Promise.resolve(jsonResponse(200, pageResponse(types)));
    });
    const user = userEvent.setup();

    renderCampaignTypes();

    await screen.findByText("Gran Recogida");
    await user.click(screen.getByRole("button", { name: "Editar Gran Recogida" }));
    const input = screen.getByLabelText(/Nombre/i);
    expect(input).toHaveValue("Gran Recogida");

    await user.clear(input);
    await user.type(input, "Gran Recogida Anual");
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));

    expect(await screen.findByText("Gran Recogida Anual")).toBeInTheDocument();
  });

  it("elimina un tipo de campaña y muestra error si está en uso", async () => {
    authenticateWith(ALL_CAMPAIGN_TYPE_PERMISSIONS);
    let types: CampaignType[] = [
      { id: 1, name: "En uso" },
      { id: 2, name: "Libre" },
    ];
    vi.spyOn(globalThis, "fetch").mockImplementation((input, init) => {
      const method = init?.method ?? "GET";
      if (method === "DELETE") {
        if (String(input).endsWith("/campaign-types/1")) {
          return Promise.resolve(jsonResponse(409));
        }
        types = types.filter((item) => item.id !== 2);
        return Promise.resolve(jsonResponse(204));
      }
      return Promise.resolve(jsonResponse(200, pageResponse(types)));
    });
    const user = userEvent.setup();

    renderCampaignTypes();

    await screen.findByText("En uso");
    await user.click(screen.getByRole("button", { name: "Eliminar En uso" }));
    await user.click(screen.getByRole("button", { name: "Eliminar" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "No se puede eliminar este tipo porque está asociado a una o más campañas.",
    );

    await user.click(screen.getByRole("button", { name: "Eliminar Libre" }));
    await user.click(screen.getByRole("button", { name: "Eliminar" }));

    await waitFor(() => {
      expect(screen.queryByText("Libre")).not.toBeInTheDocument();
    });
  });

  it("muestra la vista en solo lectura cuando el rol solo tiene permiso de listado", async () => {
    authenticateWith(["CAMPAIGN_TYPE_LIST"], "Coordinador");
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      jsonResponse(200, pageResponse([{ id: 1, name: "Gran Recogida" }])),
    );

    renderCampaignTypes();

    expect(await screen.findByText("Gran Recogida")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Añadir" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Editar/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Eliminar/i })).not.toBeInTheDocument();
  });

  it("muestra aviso de permisos cuando el usuario no puede listar tipos de campaña", async () => {
    authenticateWith([], "STORE_LEADER");
    const fetchMock = vi.spyOn(globalThis, "fetch");

    renderCampaignTypes();

    expect(await screen.findByText("Sin permisos de acceso")).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
