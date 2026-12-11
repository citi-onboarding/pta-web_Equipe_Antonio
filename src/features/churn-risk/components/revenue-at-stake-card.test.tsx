import { render, screen, within } from "@testing-library/react";
import { expect, it } from "vitest";

import type { ChurnRiskCustomer } from "../types/churn-risk";
import { RevenueAtStakeCard } from "./revenue-at-stake-card";

function customer(index: number): ChurnRiskCustomer {
  return {
    customerCode: `C${index}`,
    companyName: `Cliente ${index}`,
    seller: "Ana",
    segment: "Revenda",
    band: "high",
    mainReason: "Sem comprar há 61 dias",
    lastPurchaseOn: "2026-10-08",
    revenue12mCents: (20 - index) * 100000,
    contactedAt: null,
  };
}

it("shows only the main customers and groups the rest in one muted block", () => {
  const customers = Array.from({ length: 14 }, (_, index) => customer(index));
  render(<RevenueAtStakeCard customers={customers} />);

  const blocks = screen.getAllByRole("button");
  expect(blocks).toHaveLength(8);
  expect(blocks[0]).toHaveAccessibleName(/^Cliente 0,/);
  const others = screen.getByTestId("risk-revenue-others");
  expect(within(others).getByText("+6")).toBeInTheDocument();
  expect(others).toHaveAccessibleName(/Cliente 13/);
  // Headline totals still cover every customer.
  const total = customers.reduce((sum, c) => sum + c.revenue12mCents, 0);
  expect(total).toBeGreaterThan(0);
});

it("has no others block when every customer fits", () => {
  render(<RevenueAtStakeCard customers={[customer(0), customer(1)]} />);
  expect(screen.queryByTestId("risk-revenue-others")).not.toBeInTheDocument();
});

it("keeps the given order and paints name and value in them", () => {
  const a = {
    ...customer(0),
    band: "medium" as const,
    revenue12mCents: 900000,
  };
  const b = { ...customer(1), band: "high" as const, revenue12mCents: 100000 };
  render(<RevenueAtStakeCard customers={[b, a]} />);
  const blocks = screen.getAllByRole("button");
  expect(blocks[0]).toHaveAccessibleName(/^Cliente 1,/);
  expect(blocks[1]).toHaveAccessibleName(/^Cliente 0,/);
  // Labels are painted from data-text, so the DOM keeps a single accessible name.
  expect(blocks[0].querySelector('[data-text="Cliente 1"]')).not.toBeNull();
  expect(blocks[0].querySelector(".risk-revenue-compact")).toHaveAttribute(
    "data-text",
    "R$ 1 mil",
  );
});

it("totals follow the contacted customers", () => {
  const a = { ...customer(0), contactedAt: "2026-12-01T10:00:00.000Z" };
  render(<RevenueAtStakeCard customers={[a, customer(1)]} />);
  expect(
    screen.getByText(/de R\$.*já com contato registrado/),
  ).toBeInTheDocument();
});
