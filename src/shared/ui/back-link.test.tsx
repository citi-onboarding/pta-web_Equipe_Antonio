import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { expect, it } from "vitest";

import { BackLink } from "./back-link";

it("says where it goes back to and carries the state of that page", async () => {
  const router = createMemoryRouter(
    [
      {
        path: "/clientes/:code",
        element: (
          <BackLink to="/clientes" state={{ customerSearch: "pitanga" }}>
            Clientes
          </BackLink>
        ),
      },
      { path: "/clientes", element: <h1>Clientes</h1> },
    ],
    { initialEntries: ["/clientes/EX-C-9001"] },
  );
  render(<RouterProvider router={router} />);

  const link = screen.getByRole("link", { name: "Voltar para Clientes" });
  expect(link).toHaveAttribute("href", "/clientes");
  // A pill with the name only: no arrow, faded until hovered.
  expect(link.querySelector("svg")).toBeNull();
  expect(link).toHaveTextContent(/^Voltar para Clientes$/);
  expect(link).toHaveClass("rounded-full", "text-ink-muted", "hover:text-azul");

  await userEvent.click(link);
  expect(await screen.findByRole("heading")).toHaveTextContent("Clientes");
  expect(router.state.location.state).toEqual({ customerSearch: "pitanga" });
});
