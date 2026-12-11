import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import type { Contract, ContractList } from "../types/contracts";
import { ContractsExplorer } from "./contracts-explorer";

function contract(n: number, overrides: Partial<Contract> = {}): Contract {
  return {
    number: `CT-${String(n).padStart(3, "0")}`,
    customer: { code: `C${n}`, companyName: `Cliente ${n}` },
    endsOn: "2027-03-31",
    noticeDeadline: "2027-03-01",
    situation: "on_track",
    hasAmendment: false,
    ...overrides,
  };
}

function renderExplorer(contracts: Contract[]) {
  const list: ContractList = { asOf: "2026-12-04", contracts };
  return render(
    <MemoryRouter>
      <ContractsExplorer list={list} />
    </MemoryRouter>,
  );
}

const bodyRows = () => screen.getAllByRole("row").slice(1);

describe("ContractsExplorer", () => {
  it("shows 25 rows and loads more on request", async () => {
    const user = userEvent.setup();
    renderExplorer(Array.from({ length: 30 }, (_, i) => contract(i + 1)));
    expect(bodyRows()).toHaveLength(25);
    await user.click(screen.getByRole("button", { name: "Ver mais" }));
    expect(bodyRows()).toHaveLength(30);
    expect(screen.queryByRole("button", { name: "Ver mais" })).toBeNull();
  });

  it("filters by the typed term and says when nothing matches", async () => {
    const user = userEvent.setup();
    renderExplorer([contract(1), contract(2)]);
    await user.type(screen.getByRole("searchbox"), "cliente 2");
    expect(bodyRows()).toHaveLength(1);
    expect(screen.getByRole("status")).toHaveTextContent("1 de 2 contratos");
    await user.clear(screen.getByRole("searchbox"));
    await user.type(screen.getByRole("searchbox"), "zzz");
    expect(screen.getByText(/Nenhum contrato encontrado/)).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Limpar filtros" }));
    expect(bodyRows()).toHaveLength(2);
  });

  it("filters by a situation card and toggles it off", async () => {
    const user = userEvent.setup();
    renderExplorer([contract(1), contract(2, { situation: "expired" })]);
    const card = within(
      screen.getByRole("list", { name: "Contratos por situação" }),
    ).getByRole("button", { name: /Vencido/ });
    await user.click(card);
    expect(card).toHaveAttribute("aria-pressed", "true");
    expect(bodyRows()).toHaveLength(1);
    await user.click(card);
    expect(bodyRows()).toHaveLength(2);
  });

  it("sorts by end of validity", async () => {
    const user = userEvent.setup();
    renderExplorer([
      contract(1, { endsOn: "2027-06-01" }),
      contract(2, { endsOn: "2027-01-01" }),
    ]);
    await user.click(screen.getByRole("button", { name: "Fim da vigência" }));
    expect(bodyRows()[0]).toHaveTextContent("CT-002");
  });

  it("offers no sort by customer", () => {
    renderExplorer([contract(1)]);
    expect(
      screen.queryByRole("button", { name: "Cliente" }),
    ).not.toBeInTheDocument();
  });
});
