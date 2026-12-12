import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { describe, expect, it } from "vitest";

import { DataTable } from "./data-table";
import type { DataTableColumn } from "./data-table";

type Parcel = { id: string; name: string; weight: string; late: boolean };

const parcels: Parcel[] = [
  { id: "b", name: "Beta", weight: "2 kg", late: true },
  { id: "a", name: "Alfa", weight: "1 kg", late: false },
];

const columns: DataTableColumn<Parcel>[] = [
  { header: "Pacote", cell: (parcel) => parcel.name },
  { header: "Peso", cell: (parcel) => parcel.weight },
  {
    header: "Pedido",
    wide: true,
    labelled: false,
    cell: (parcel) => <a href={`/${parcel.id}`}>Ver pedido</a>,
  },
];

function renderTable(needsAttention?: (parcel: Parcel) => boolean) {
  return render(
    <DataTable
      label="Pacotes"
      columns={columns}
      rows={parcels}
      rowKey={(parcel) => parcel.id}
      needsAttention={needsAttention}
    />,
  );
}

/** What a screen reader reads in a cell: the narrow labels are hidden from it. */
function spoken(cell: HTMLElement) {
  const copy = cell.cloneNode(true) as HTMLElement;
  for (const hidden of copy.querySelectorAll('[aria-hidden="true"]')) {
    hidden.remove();
  }
  return copy.textContent;
}

describe("DataTable", () => {
  it("is a named table with its headers and its rows in the given order", () => {
    renderTable();

    const table = screen.getByRole("table", { name: "Pacotes" });
    expect(
      within(table)
        .getAllByRole("columnheader")
        .map((header) => header.textContent),
    ).toEqual(["Pacote", "Peso", "Pedido"]);
    const [, ...rows] = within(table).getAllByRole("row");
    expect(
      rows.map((row) => within(row).getAllByRole("cell").map(spoken)),
    ).toEqual([
      ["Beta", "2 kg", "Ver pedido"],
      ["Alfa", "1 kg", "Ver pedido"],
    ]);
    expect(screen.getAllByRole("link")[0]).toHaveAttribute("href", "/b");
  });

  // Narrow screens change the display of every part, which makes some browsers
  // drop the native semantics, so each part says its own role.
  it("keeps its semantics when shown as cards", () => {
    const { container } = renderTable();

    for (const [selector, role] of [
      ["table", "table"],
      ["thead, tbody", "rowgroup"],
      ["tr", "row"],
      ["th", "columnheader"],
      ["td", "cell"],
    ]) {
      const parts = container.querySelectorAll(selector);
      expect(parts.length).toBeGreaterThan(0);
      for (const part of parts) expect(part).toHaveAttribute("role", role);
    }
  });

  it("labels the values inside a card, except the title and unlabelled ones", () => {
    const { container } = renderTable();

    const [firstRow] = container.querySelectorAll("tbody tr");
    expect(
      Array.from(
        firstRow.querySelectorAll("td"),
        (cell) =>
          cell.querySelector('[data-mobile-label][aria-hidden="true"]')
            ?.textContent ?? null,
      ),
    ).toEqual([null, "Peso", null]);
  });

  it("marks only the rows that need attention", () => {
    const { container } = renderTable((parcel) => parcel.late);

    expect(
      Array.from(container.querySelectorAll("tbody tr"), (row) =>
        row.getAttribute("data-attention"),
      ),
    ).toEqual(["true", null]);
  });

  it("marks no row unless told how", () => {
    const { container } = renderTable();

    expect(container.querySelector("[data-attention]")).toBeNull();
  });
});

describe("DataTable with a row link", () => {
  function renderLinked() {
    const router = createMemoryRouter(
      [
        {
          path: "/",
          element: (
            <DataTable
              label="Pacotes"
              columns={[
                ...columns.slice(0, 2),
                {
                  header: "Ação",
                  cell: () => <button type="button">Marcar</button>,
                },
              ]}
              rows={parcels}
              rowKey={(parcel) => parcel.id}
              rowLink={(parcel) => ({
                to: `/pacotes/${parcel.id}`,
                state: { from: "lista" },
              })}
            />
          ),
        },
        { path: "/pacotes/:id", element: <h1>Pacote</h1> },
      ],
      { initialEntries: ["/"] },
    );
    render(<RouterProvider router={router} />);
    return router;
  }

  it("opens the row's page on a click anywhere in the row", async () => {
    const router = renderLinked();
    await userEvent.click(screen.getByText("2 kg"));
    expect(await screen.findByRole("heading")).toHaveTextContent("Pacote");
    expect(router.state.location.pathname).toBe("/pacotes/b");
    expect(router.state.location.state).toEqual({ from: "lista" });
  });

  it("leaves a control inside the row to do only its own action", async () => {
    const router = renderLinked();
    await userEvent.click(
      screen.getAllByRole("button", { name: "Marcar" })[0]!,
    );
    expect(router.state.location.pathname).toBe("/");
  });
});
