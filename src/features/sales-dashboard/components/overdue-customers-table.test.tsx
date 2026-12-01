import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";

import { getExampleOverdueCustomers } from "../lib/example-sales-dashboard";
import { OverdueCustomersTable } from "./overdue-customers-table";

it("uses the approved typography for the seller filter label", async () => {
  const overdue = await getExampleOverdueCustomers();
  render(<OverdueCustomersTable overdue={overdue} showSeller />);
  const label = screen.getByLabelText("Vendedor").closest("label");
  expect(label?.querySelector("span")).toHaveClass(
    "font-display",
    "text-ink-muted",
    "text-sm",
    "font-semibold",
  );
});
