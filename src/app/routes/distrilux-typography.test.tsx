import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import { CustomerResultsList } from "@/features/customer-lookup/components/customer-results-list";
import type { CustomerSummary } from "@/features/customer-lookup/types/customer-lookup";

import { HomePage } from "./home-page";
import { NotFoundPage } from "./not-found-page";

const customer: CustomerSummary = {
  code: "C9001",
  companyName: "Obras Pitanga Ltda",
  cnpj: "12345678000199",
  city: "Recife",
  state: "PE",
  seller: "Ana Lima",
  status: "ATIVO",
};

describe("DistriLux display typography", () => {
  it("uses the display role for the portal home title", () => {
    render(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>,
    );

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Start with enforced architecture, not accidental conventions.",
      }),
    ).toHaveClass("font-display");
  });

  it("uses the display role for the not-found title", () => {
    render(
      <MemoryRouter>
        <NotFoundPage />
      </MemoryRouter>,
    );

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Página não encontrada",
      }),
    ).toHaveClass("font-display");
  });

  it("uses the display role for customer result titles", () => {
    render(
      <MemoryRouter>
        <CustomerResultsList customers={[customer]} showSeller />
      </MemoryRouter>,
    );

    expect(
      screen.getByRole("heading", {
        level: 2,
        name: "Obras Pitanga Ltda",
      }),
    ).toHaveClass("font-display");
  });
});
