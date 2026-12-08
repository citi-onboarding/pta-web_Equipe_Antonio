import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { customerRecordFixture } from "../__tests__/customer-fixtures";
import { customerRecordSchema } from "../types/customer-lookup";
import { CreditLimitBox } from "./credit-limit-box";

/** The parts of the bar, in order, each with its share of the width. */
function renderBar(amounts: {
  creditLimitCents?: number;
  openCents?: number;
  overdueCents?: number;
  availableCents?: number;
}) {
  const customer = customerRecordSchema.parse({
    ...customerRecordFixture(),
    ...amounts,
  });
  const { container } = render(<CreditLimitBox customer={customer} />);
  const bar = container.querySelector<HTMLElement>(".credit-bar");
  return [...(bar?.children ?? [])].map((part) => [
    (part as HTMLElement).dataset.part,
    Number((part as HTMLElement).style.flexGrow),
  ]);
}

describe("CreditLimitBox", () => {
  it("divides the limit among open, overdue and available", () => {
    expect(renderBar({})).toEqual([
      ["open", 1_800_000],
      ["overdue", 600_000],
      ["available", 2_600_000],
    ]);
  });

  it("hides the bar from assistive technology, which has the amounts", () => {
    renderBar({});
    expect(document.querySelector(".credit-bar")).toHaveAttribute(
      "aria-hidden",
      "true",
    );
    expect(screen.getByText(/26\.000,00/)).toBeVisible();
  });

  it.each([
    ["a negative available amount", { availableCents: -50_000 }],
    ["no available amount", { availableCents: 0 }],
  ])("leaves out %s", (_, amounts) => {
    expect(renderBar(amounts).map(([part]) => part)).toEqual([
      "open",
      "overdue",
    ]);
  });

  it("leaves out an overdue amount of zero", () => {
    expect(renderBar({ overdueCents: 0 }).map(([part]) => part)).toEqual([
      "open",
      "available",
    ]);
  });

  it("shows what was used when there is no limit", () => {
    expect(
      renderBar({
        creditLimitCents: 0,
        openCents: 10_000,
        overdueCents: 0,
        availableCents: -10_000,
      }),
    ).toEqual([["open", 10_000]]);
  });

  it("stays empty when everything is zero", () => {
    expect(
      renderBar({
        creditLimitCents: 0,
        openCents: 0,
        overdueCents: 0,
        availableCents: 0,
      }),
    ).toEqual([]);
    expect(document.querySelector(".credit-bar")).toBeInTheDocument();
  });
});
