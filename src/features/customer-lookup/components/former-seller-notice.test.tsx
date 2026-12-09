import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { FormerSellerNotice } from "./former-seller-notice";

describe("FormerSellerNotice", () => {
  it("names the current seller without adding a nested landmark or note role", () => {
    render(<FormerSellerNotice seller="Nilo Serafim" />);

    expect(
      screen.getByText(
        "Este cliente agora é atendido por Nilo Serafim. Você vê só os títulos do período em que o atendeu.",
      ),
    ).toBeVisible();
    expect(screen.queryByRole("complementary")).not.toBeInTheDocument();
    expect(screen.queryByRole("note")).not.toBeInTheDocument();
  });
});
