import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { Toast } from "./toast";

afterEach(() => {
  vi.useRealTimers();
});

describe("Toast", () => {
  it("renders nothing when there is no message", () => {
    render(<Toast message={null} />);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("announces the message in a polite status region", () => {
    render(<Toast message="Contato registrado: Obras Pitanga Ltda." />);
    const status = screen.getByRole("status");
    expect(status).toHaveTextContent(
      "Contato registrado: Obras Pitanga Ltda.",
    );
    expect(status).toHaveAttribute("aria-live", "polite");
    expect(status).toHaveAttribute("aria-atomic", "true");
  });

  it("calls onDismiss after durationMs and clears the timer on unmount", () => {
    vi.useFakeTimers();
    const onDismiss = vi.fn();
    const { unmount } = render(
      <Toast
        message="Contato registrado: Obras Pitanga Ltda."
        durationMs={3000}
        onDismiss={onDismiss}
      />,
    );

    act(() => {
      vi.advanceTimersByTime(2999);
    });
    expect(onDismiss).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(onDismiss).toHaveBeenCalledTimes(1);

    onDismiss.mockClear();
    unmount();
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(onDismiss).not.toHaveBeenCalled();
  });
});
