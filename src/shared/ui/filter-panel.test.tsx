import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { FilterField, filterControl, FilterPanel } from "./filter-panel";

describe("FilterPanel", () => {
  it("names each control with its label", async () => {
    render(
      <FilterPanel label="Filtros dos pedidos">
        <FilterField label="Buscar cliente">
          <input type="search" className={filterControl} />
        </FilterField>
        <FilterField label="Status">
          <select className={filterControl}>
            <option>Todos os status</option>
          </select>
        </FilterField>
      </FilterPanel>,
    );

    expect(
      screen.getByRole("form", { name: "Filtros dos pedidos" }),
    ).toHaveClass("bg-surface-raised", "border-line", "rounded-lg");
    const search = screen.getByRole("searchbox", { name: "Buscar cliente" });
    await userEvent.click(screen.getByText("Buscar cliente"));
    expect(search).toHaveFocus();
    for (const control of [
      search,
      screen.getByRole("combobox", { name: "Status" }),
    ]) {
      // 48 px, on the dark field with the strong border of the prototype.
      expect(control).toHaveClass(
        "min-h-12",
        "bg-surface",
        "border-line-forte",
      );
    }
  });

  it("never reloads the page when a field is submitted", () => {
    const onSubmit = vi.fn();
    render(
      <FilterPanel label="Filtros" onSubmit={onSubmit}>
        <FilterField label="Vendedor">
          <input className={filterControl} />
        </FilterField>
      </FilterPanel>,
    );

    expect(fireEvent.submit(screen.getByRole("form"))).toBe(false);
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it("needs no submit handler", () => {
    render(<FilterPanel label="Filtros">{null}</FilterPanel>);

    expect(fireEvent.submit(screen.getByRole("form"))).toBe(false);
  });
});
