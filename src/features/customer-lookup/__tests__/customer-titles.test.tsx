import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { CustomerTitles } from "../components/customer-titles";
import { customerRecordSchema } from "../types/customer-lookup";
import { customerRecordFixture } from "./customer-fixtures";

const customer = customerRecordSchema.parse({
  ...customerRecordFixture(),
  access: "FULL" as const,
  asOf: "2026-12-08",
  titles: [
    {
      number: 1,
      amountCents: 800_000,
      issuedOn: "2026-11-17",
      dueOn: "2026-12-17",
      paidOn: "2026-11-27",
    },
    {
      number: 2,
      amountCents: 100,
      issuedOn: "2026-12-01",
      dueOn: "2026-12-07",
      paidOn: null,
    },
    {
      number: 3,
      amountCents: 50,
      issuedOn: "2026-12-01",
      dueOn: "2026-12-08",
      paidOn: null,
    },
    {
      number: 4,
      amountCents: 75,
      issuedOn: "2026-12-01",
      dueOn: "2026-12-09",
      paidOn: null,
    },
  ],
});

describe("customer titles", () => {
  it("formats cents and civil dates and distinguishes paid, overdue and open titles", () => {
    render(<CustomerTitles customer={customer} />);
    const region = screen.getByRole("region", { name: "Títulos" });
    expect(within(region).getByText("R$ 8.000,00")).toBeInTheDocument();
    expect(within(region).getByText("17/11/2026")).toBeInTheDocument();
    expect(within(region).getByText("Pago em 27/11/2026")).toBeInTheDocument();
    expect(within(region).getByText("Vencido")).toBeInTheDocument();
    expect(within(region).getAllByText("Em aberto")).toHaveLength(2);
  });

  it("shows a summary, relative due hints and overdue titles first", () => {
    render(<CustomerTitles customer={customer} />);
    const region = screen.getByRole("region", { name: "Títulos" });
    expect(region).toHaveTextContent(
      "4 títulos · R$ 2,25 em aberto · R$ 1,00 vencidos",
    );
    expect(within(region).getByText("há 1 dia")).toBeInTheDocument();
    expect(within(region).getByText("hoje")).toBeInTheDocument();
    const rows = within(
      screen.getByRole("table", { name: "Títulos do cliente" }),
    ).getAllByRole("row");
    expect(rows[1]).toHaveTextContent("Vencido");
  });

  it("leaves the overdue total out of the summary for a former seller", () => {
    const formerSeller = customerRecordSchema.parse({
      ...customer,
      access: "FORMER_SELLER",
      creditLimitCents: null,
      openCents: null,
      overdueCents: null,
      availableCents: null,
      overdueReceivables: null,
      newOrder: null,
    });
    render(<CustomerTitles customer={formerSeller} />);
    const region = screen.getByRole("region", { name: "Títulos" });
    expect(region).toHaveTextContent("4 títulos · R$ 2,25 em aberto");
    expect(region).not.toHaveTextContent("vencidos");
  });

  it("collapses long lists behind a toggle", async () => {
    const many = Array.from({ length: 10 }, (_, index) => ({
      number: 100 + index,
      amountCents: 1000 + index,
      issuedOn: "2026-12-01",
      dueOn: "2026-12-20",
      paidOn: null,
    }));
    render(<CustomerTitles customer={{ ...customer, titles: many }} />);
    const table = screen.getByRole("table", { name: "Títulos do cliente" });
    expect(within(table).getAllByRole("row")).toHaveLength(9);
    const toggle = screen.getByRole("button", { name: /Mostrar todos/ });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(toggle);
    expect(within(table).getAllByRole("row")).toHaveLength(11);
    expect(
      screen.getByRole("button", { name: "Mostrar menos" }),
    ).toHaveAttribute("aria-expanded", "true");
  });

  it("keeps an unpaid title open on its due date by the server asOf, not the browser clock", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(new Date("2026-12-09T01:00:00-03:00"));
      render(<CustomerTitles customer={customer} />);

      const today = screen.getByText("08/12/2026").closest("tr")!;
      expect(within(today).getByText("Em aberto")).toBeVisible();
      expect(within(today).queryByText("Vencido")).not.toBeInTheDocument();
      expect(
        within(screen.getByText("07/12/2026").closest("tr")!).getByText(
          "Vencido",
        ),
      ).toBeVisible();
    } finally {
      vi.useRealTimers();
    }
  });

  it("announces an empty title list", () => {
    render(<CustomerTitles customer={{ ...customer, titles: [] }} />);
    expect(screen.getByRole("region", { name: "Títulos" })).toHaveTextContent(
      "Nenhum título disponível.",
    );
  });
});
