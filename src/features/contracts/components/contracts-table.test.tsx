import { render as plainRender, screen, within } from "@testing-library/react";
import type { ReactElement } from "react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { Contract, ContractList } from "../types/contracts";
import { ContractsTable } from "./contracts-table";

function render(ui: ReactElement) {
  return plainRender(<MemoryRouter>{ui}</MemoryRouter>);
}

afterEach(() => {
  vi.unstubAllEnvs();
});

function contract(overrides: Partial<Contract> & Pick<Contract, "number">) {
  return {
    customer: { code: `C-${overrides.number}`, companyName: "Customer Ltd" },
    endsOn: "2027-03-31",
    noticeDeadline: "2027-03-01",
    situation: "on_track",
    hasAmendment: false,
    ...overrides,
  } satisfies Contract;
}

function list(contracts: Contract[], asOf = "2026-12-04"): ContractList {
  return { asOf, contracts };
}

/** A cell's value, without the label shown only on narrow screens. */
function cellValue(cell: HTMLElement) {
  const copy = cell.cloneNode(true) as HTMLElement;
  copy
    .querySelectorAll("[data-mobile-label], [data-relative]")
    .forEach((label) => label.remove());
  return copy.textContent?.trim();
}

/** Value of each body row, cell by cell. */
function bodyRows() {
  const [, ...rows] = screen.getAllByRole("row");
  return rows.map((row) => within(row).getAllByRole("cell").map(cellValue));
}

function rowOf(number: string) {
  const row = screen
    .getAllByRole("row")
    .find((candidate) => candidate.textContent?.includes(number));
  if (!row) throw new Error(`No row for ${number}`);
  return row;
}

describe("ContractsTable", () => {
  it("shows each contract's fields in the order received", () => {
    render(
      <ContractsTable
        list={list([
          contract({
            number: "CT-2",
            customer: { code: "C-2", companyName: "Delta Lighting Ltd" },
            endsOn: "2027-01-01",
            noticeDeadline: "2026-12-02",
            situation: "notice_overdue",
          }),
          contract({
            number: "CT-1",
            customer: { code: "C-1", companyName: "Echo Cables Ltd" },
            endsOn: "2027-03-31",
            noticeDeadline: "2027-03-01",
          }),
        ])}
      />,
    );

    expect(
      screen.getAllByRole("columnheader").map((h) => h.textContent),
    ).toEqual([
      "Cliente",
      "Número",
      "Fim da vigência",
      "Data limite de aviso",
      "Situação",
    ]);
    expect(bodyRows()).toEqual([
      [
        "Delta Lighting Ltd",
        "CT-2",
        "01/01/2027",
        "02/12/2026",
        "Prazo de aviso vencido",
      ],
      ["Echo Cables Ltd", "CT-1", "31/03/2027", "01/03/2027", "Em dia"],
    ]);
  });

  it("does not sort by date: a list out of date order stays as received", () => {
    render(
      <ContractsTable
        list={list([
          contract({ number: "CT-9", noticeDeadline: "2027-05-01" }),
          contract({ number: "CT-8", noticeDeadline: "2026-12-20" }),
          contract({ number: "CT-7", noticeDeadline: "2027-01-10" }),
        ])}
      />,
    );

    expect(bodyRows().map((row) => row[1])).toEqual(["CT-9", "CT-8", "CT-7"]);
  });

  it("keeps the calendar day of every date in a time zone west of UTC", () => {
    vi.stubEnv("TZ", "Pacific/Honolulu");
    render(
      <ContractsTable
        list={list(
          [
            contract({
              number: "CT-3",
              endsOn: "2027-01-01",
              noticeDeadline: "2026-12-01",
            }),
          ],
          "2026-12-31",
        )}
      />,
    );

    expect(bodyRows()[0].slice(2, 4)).toEqual(["01/01/2027", "01/12/2026"]);
  });

  it("labels the four situations, with the notice deadline in Avisar até", () => {
    render(
      <ContractsTable
        list={list([
          contract({ number: "CT-A", situation: "on_track" }),
          contract({
            number: "CT-B",
            situation: "notify_by",
            noticeDeadline: "2026-12-15",
          }),
          contract({ number: "CT-C", situation: "notice_overdue" }),
          contract({ number: "CT-D", situation: "expired" }),
        ])}
      />,
    );

    const situations = bodyRows().map((row) => row[4]);
    expect(situations).toEqual([
      "Em dia",
      "Avisar até 15/12/2026",
      "Prazo de aviso vencido",
      "Vencido",
    ]);
    expect(
      screen
        .getAllByRole("row")
        .slice(1)
        .map((row) =>
          row.querySelector("svg[aria-hidden=true]")?.getAttribute("data-icon"),
        ),
    ).toEqual(["check", "clock", "alert", "cross"]);
  });

  it("labels an automatically renewed contract with its own distinct icon as the server sent it", () => {
    render(
      <ContractsTable
        list={list([
          contract({ number: "CT-A", situation: "on_track" }),
          contract({ number: "CT-B", situation: "notify_by" }),
          contract({ number: "CT-C", situation: "notice_overdue" }),
          contract({ number: "CT-D", situation: "expired" }),
          contract({
            number: "CT-RENEWED",
            situation: "renewed_automatically",
            endsOn: "2026-11-30",
            noticeDeadline: "2026-10-31",
          }),
        ])}
      />,
    );

    const renewedRow = rowOf("CT-RENEWED");
    expect(
      within(renewedRow).getByText("Renovado automaticamente"),
    ).toBeVisible();
    const icons = screen
      .getAllByRole("row")
      .slice(1)
      .map((row) =>
        row.querySelector("svg[aria-hidden=true]")?.getAttribute("data-icon"),
      );
    expect(icons).toEqual(["check", "clock", "alert", "cross", "sync"]);
    expect(new Set(icons).size).toBe(5);
  });

  it("shows the situation as sent, even when the dates suggest another one", () => {
    render(
      <ContractsTable
        list={list([
          contract({
            number: "CT-E",
            noticeDeadline: "2027-06-01",
            endsOn: "2027-07-01",
            situation: "notice_overdue",
          }),
          contract({
            number: "CT-F",
            noticeDeadline: "2026-01-01",
            endsOn: "2026-02-01",
            situation: "on_track",
          }),
          contract({
            number: "CT-G",
            noticeDeadline: "2028-01-01",
            endsOn: "2028-02-01",
            situation: "notify_by",
          }),
        ])}
      />,
    );

    expect(
      within(rowOf("CT-E")).getByText("Prazo de aviso vencido"),
    ).toBeVisible();
    expect(within(rowOf("CT-F")).getByText("Em dia")).toBeVisible();
    expect(
      within(rowOf("CT-G")).getByText("Avisar até 01/01/2028"),
    ).toBeVisible();
  });

  it("marks for attention only the contracts whose notice deadline is past or near", () => {
    render(
      <ContractsTable
        list={list([
          contract({ number: "CT-A", situation: "on_track" }),
          contract({ number: "CT-B", situation: "notify_by" }),
          contract({ number: "CT-C", situation: "notice_overdue" }),
          contract({ number: "CT-D", situation: "expired" }),
          contract({ number: "CT-E", situation: "renewed_automatically" }),
        ])}
      />,
    );

    expect(
      screen
        .getAllByRole("row")
        .slice(1)
        .map((row) => row.getAttribute("data-attention")),
    ).toEqual([null, "true", "true", null, null]);
  });

  it("marks only the amended contracts", () => {
    render(
      <ContractsTable
        list={list([
          contract({ number: "CT-H", hasAmendment: true }),
          contract({ number: "CT-I", hasAmendment: false }),
        ])}
      />,
    );

    expect(within(rowOf("CT-H")).getByText("Aditivo")).toBeVisible();
    expect(within(rowOf("CT-I")).queryByText("Aditivo")).toBeNull();
    expect(screen.getAllByText("Aditivo")).toHaveLength(1);
  });

  it("labels narrow-screen cells like the column headers, hidden from assistive technology", () => {
    render(<ContractsTable list={list([contract({ number: "CT-J" })])} />);

    const labels = Array.from(
      rowOf("CT-J").querySelectorAll("[data-mobile-label]"),
    );
    expect(labels.map((label) => label.textContent)).toEqual([
      "Número",
      "Fim da vigência",
      "Data limite de aviso",
      "Situação",
    ]);
    expect(
      labels.every((label) => label.getAttribute("aria-hidden") === "true"),
    ).toBe(true);
  });

  it("names every table part's role explicitly, so a phone layout that changes display keeps the semantics", () => {
    const { container } = render(
      <ContractsTable list={list([contract({ number: "CT-K" })])} />,
    );

    const roleOf = (selector: string) =>
      Array.from(container.querySelectorAll(selector)).map((element) =>
        element.getAttribute("role"),
      );
    expect(roleOf("table")).toEqual(["table"]);
    expect(roleOf("thead, tbody")).toEqual(["rowgroup", "rowgroup"]);
    expect(roleOf("tr")).toEqual(["row", "row"]);
    expect(roleOf("th")).toEqual(Array(5).fill("columnheader"));
    expect(roleOf("td")).toEqual(Array(5).fill("cell"));
  });

  it("says there is no contract, without a table, for an empty list", () => {
    render(<ContractsTable list={list([])} />);

    expect(screen.getByText("Nenhum contrato cadastrado")).toBeVisible();
    expect(screen.queryByRole("table")).toBeNull();
  });
});

describe("ContractsTable customer and distance", () => {
  it("links the customer to the record and words the days to each date", () => {
    render(
      <ContractsTable
        list={list([
          contract({
            number: "CT-9",
            customer: { code: "C 9", companyName: "Nove Ltda" },
            endsOn: "2026-12-14",
            noticeDeadline: "2026-12-03",
          }),
        ])}
      />,
    );
    expect(screen.getByRole("link", { name: "Nove Ltda" })).toHaveAttribute(
      "href",
      "/clientes/C%209",
    );
    const row = rowOf("CT-9");
    expect(row).toHaveTextContent("em 10 dias");
    expect(row).toHaveTextContent("ontem");
  });
});
