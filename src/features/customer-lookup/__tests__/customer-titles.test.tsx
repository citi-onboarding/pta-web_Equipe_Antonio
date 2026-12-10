import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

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

  it("announces an empty title list", () => {
    render(<CustomerTitles customer={{ ...customer, titles: [] }} />);
    expect(screen.getByRole("region", { name: "Títulos" })).toHaveTextContent(
      "Nenhum título disponível.",
    );
  });
});
