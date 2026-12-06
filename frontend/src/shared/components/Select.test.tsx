import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import { FilterSelect, Select } from "./Select";

const OPTIONS = [
  { value: "mlg", label: "Málaga" },
  { value: "trm", label: "Torremolinos" },
  { value: "mrb", label: "Marbella" },
];

function ControlledSelect() {
  const [value, setValue] = useState("");
  return <Select options={OPTIONS} value={value} onChange={setValue} ariaLabel="Localidad" />;
}

function ControlledFilter() {
  const [value, setValue] = useState("");
  return (
    <FilterSelect
      allLabel="Todas las localidades"
      options={OPTIONS}
      value={value}
      onChange={setValue}
    />
  );
}

describe("Select", () => {
  it("filtra las opciones ignorando tildes y selecciona la elegida", async () => {
    const user = userEvent.setup();
    render(<ControlledSelect />);

    await user.click(screen.getByRole("button", { name: "Localidad" }));
    await user.type(screen.getByRole("textbox", { name: "Buscar opción" }), "malaga");

    expect(screen.getAllByRole("option")).toHaveLength(1);
    await user.click(screen.getByRole("option", { name: "Málaga" }));

    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Localidad" })).toHaveTextContent("Málaga");
  });

  it("se cierra al pulsar fuera", async () => {
    const user = userEvent.setup();
    render(<ControlledSelect />);

    await user.click(screen.getByRole("button", { name: "Localidad" }));
    expect(screen.getByRole("listbox")).toBeInTheDocument();
    await user.click(document.body);

    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });
});

describe("FilterSelect", () => {
  it("muestra el filtro activo y permite quitarlo", async () => {
    const user = userEvent.setup();
    render(<ControlledFilter />);

    await user.click(screen.getByRole("button", { name: "Todas las localidades" }));
    await user.click(screen.getByRole("option", { name: "Marbella" }));
    expect(screen.getByRole("button", { name: "Todas las localidades" })).toHaveTextContent(
      "Marbella",
    );

    await user.click(screen.getByRole("button", { name: "Quitar filtro: Todas las localidades" }));
    expect(screen.getByRole("button", { name: "Todas las localidades" })).not.toHaveTextContent(
      "Marbella",
    );
  });
});
