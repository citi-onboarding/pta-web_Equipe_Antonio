import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";

import { SampleNotice } from "./sample-notice";

it("marks sample data as a note in a dashed box", () => {
  render(<SampleNotice>Dados de exemplo</SampleNotice>);

  const notice = screen.getByRole("note");
  expect(notice).toHaveTextContent(/^Dados de exemplo$/);
  expect(notice).toHaveClass("border-dashed", "text-sm", "font-semibold");
});
