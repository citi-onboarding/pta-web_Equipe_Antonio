import { render, screen, within } from "@testing-library/react";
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

  it("keeps an unpaid title open on its due date by the server asOf, not the browser clock", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(new Date("2026-12-09T01:00:00-03:00"));
      render(<CustomerTitles customer={customer} />);

      const today = screen.getByText("08/12/2026").closest("li")!;
      expect(within(today).getByText("Em aberto")).toBeVisible();
      expect(within(today).queryByText("Vencido")).not.toBeInTheDocument();
      expect(
        within(screen.getByText("07/12/2026").closest("li")!).getByText(
          "Vencido",
        ),
      ).toBeVisible();
    } finally {
      vi.useRealTimers();
    }
  });

  it.fails(
    "S3-40-A4 renders every installment sharing a number without duplicate keys",
    () => {
      const warning = vi
        .spyOn(console, "error")
        .mockImplementation(() => undefined);
      try {
        render(
          <CustomerTitles
            customer={{
              ...customer,
              titles: customer.titles
                .slice(1)
                .map((title) => ({ ...title, number: 42 })),
            }}
          />,
        );
        const region = within(screen.getByRole("region", { name: "Títulos" }));
        expect(region.getAllByText("42")).toHaveLength(3);
        for (const amount of ["R$ 1,00", "R$ 0,50", "R$ 0,75"])
          expect(region.getByText(amount)).toBeVisible();
        expect(warning.mock.calls.flat().join(" ")).not.toMatch(
          /same key|duplicate key/i,
        );
      } finally {
        warning.mockRestore();
      }
    },
  );

  it("announces an empty title list", () => {
    render(<CustomerTitles customer={{ ...customer, titles: [] }} />);
    expect(screen.getByRole("region", { name: "Títulos" })).toHaveTextContent(
      "Nenhum título disponível.",
    );
  });
});
