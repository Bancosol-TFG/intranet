import { describe, expect, it } from "vitest";
import { isMonthOutOfRange, monthGrid, parseTypedDate, parseTypedTime } from "./dateTime";

describe("parseTypedDate", () => {
  it.each([
    ["05/03/2026", "2026-03-05"],
    ["5-3-26", "2026-03-05"],
    ["05032026", "2026-03-05"],
    ["2026-03-05", "2026-03-05"],
  ])("interpreta %s", (text, expected) => {
    expect(parseTypedDate(text)).toBe(expected);
  });

  it("rechaza fechas que no existen o con formato inválido", () => {
    expect(parseTypedDate("31/02/2026")).toBeNull();
    expect(parseTypedDate("mañana")).toBeNull();
  });
});

describe("parseTypedTime", () => {
  it.each([
    ["9", "09:00"],
    ["9:30", "09:30"],
    ["930", "09:30"],
    ["21h15", "21:15"],
  ])("interpreta %s", (text, expected) => {
    expect(parseTypedTime(text)).toBe(expected);
  });

  it("rechaza horas fuera del día", () => {
    expect(parseTypedTime("24:00")).toBeNull();
    expect(parseTypedTime("10:75")).toBeNull();
  });
});

describe("calendario mensual", () => {
  it("empieza las semanas en lunes y completa semanas enteras", () => {
    const days = monthGrid(new Date(2026, 1, 1));
    expect(days).toHaveLength(35);
    expect(days[0].getDay()).toBe(1);
    expect(days[6].getDate()).toBe(1);
  });

  it("detecta meses fuera del rango permitido", () => {
    expect(isMonthOutOfRange(2026, 0, "2026-02-01")).toBe(true);
    expect(isMonthOutOfRange(2026, 1, "2026-02-15", "2026-03-01")).toBe(false);
  });
});
