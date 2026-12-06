import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { RouterProvider } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";
import { router } from "../router";

describe("plantilla base", () => {
  it("muestra la página de inicio dentro del layout con la navegación principal", async () => {
    render(<RouterProvider router={router} />);

    expect(await screen.findByRole("heading", { name: "Inicio" })).toBeInTheDocument();
    const navigation = screen.getByRole("complementary", { name: "Navegación principal" });
    expect(navigation).toHaveTextContent("BANCOSOL");
    expect(screen.getByRole("link", { name: "Inicio" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Tiendas" })).toBeDisabled();
  });

  it("pliega la barra lateral", async () => {
    const user = userEvent.setup();
    render(<RouterProvider router={router} />);

    await user.click(await screen.findByRole("button", { name: "Ocultar barra lateral" }));

    expect(screen.getByRole("complementary", { name: "Navegación principal" })).toHaveAttribute(
      "data-collapsed",
      "true",
    );
    expect(screen.getByRole("button", { name: "Mostrar barra lateral" })).toBeInTheDocument();
  });
});
