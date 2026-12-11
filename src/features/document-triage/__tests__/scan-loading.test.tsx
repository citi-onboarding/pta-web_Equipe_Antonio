import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ScanLoading } from "../components/scan-loading";
import { SCAN_DURATION_MS } from "../lib/scan-duration";

describe("ScanLoading", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("announces the wait politely with an indeterminate progressbar", () => {
    render(<ScanLoading fileName="pedido.pdf" />);

    expect(screen.getByRole("progressbar")).not.toHaveAttribute(
      "aria-valuenow",
    );
    expect(screen.getByRole("status")).toHaveTextContent(
      "Analisando o documento…",
    );
    expect(screen.getByRole("status")).toHaveAttribute("aria-live", "polite");
    expect(screen.getByText("pedido.pdf")).toBeInTheDocument();
    expect(screen.getByTestId("scan-sweep")).toBeInTheDocument();
    expect(screen.getByTestId("scan-truck")).toBeInTheDocument();
  });

  it("scans for the shared duration, then waits with the bar full", () => {
    const { container } = render(<ScanLoading />);
    const root = container.firstElementChild as HTMLElement;

    expect(SCAN_DURATION_MS).toBe(6000);
    expect(root.style.getPropertyValue("--scan-duration")).toBe("6000ms");
    expect(root).toHaveAttribute("data-phase", "scanning");

    act(() => {
      vi.advanceTimersByTime(SCAN_DURATION_MS - 1);
    });
    expect(root).toHaveAttribute("data-phase", "scanning");

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(root).toHaveAttribute("data-phase", "waiting");
    expect(screen.getByRole("progressbar")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(
      "Analisando o documento…",
    );
  });
});
