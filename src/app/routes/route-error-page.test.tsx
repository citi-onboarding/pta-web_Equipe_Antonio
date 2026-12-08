import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { RouteErrorPage } from "./route-error-page";

function renderFailingRoute(failure: () => never) {
  const router = createMemoryRouter(
    [
      {
        path: "/",
        loader: failure,
        element: <div />,
        errorElement: <RouteErrorPage />,
      },
    ],
    { initialEntries: ["/"] },
  );
  render(<RouterProvider router={router} />);
  return router;
}

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe("RouteErrorPage", () => {
  it("explains a route response in Portuguese without the server's status text", async () => {
    renderFailingRoute(() => {
      throw new Response(null, { status: 503, statusText: "Unavailable" });
    });

    const heading = await screen.findByRole("heading", {
      level: 1,
      name: "Não foi possível abrir esta página",
    });
    expect(heading).toHaveClass("font-display");
    // The shared page heading carries the explanation as its subtitle.
    expect(heading.parentElement?.textContent).toBe(
      "Não foi possível abrir esta páginaErro 503. Tente novamente em instantes.",
    );
    expect(document.body).not.toHaveTextContent("Unavailable");
  });

  it("keeps the message of an unexpected error off the page", async () => {
    renderFailingRoute(() => {
      throw new Error("private internal detail");
    });

    expect(
      await screen.findByText("Tente novamente em instantes."),
    ).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent("private internal detail");
  });

  it("reloads the whole portal from the home link instead of rendering the failure again in place", async () => {
    renderFailingRoute(() => {
      throw new Error("persistent failure");
    });
    const home = await screen.findByRole("link", { name: "Voltar ao início" });
    let handledInPlace: boolean | undefined;
    const recordClick = (event: MouseEvent) => {
      handledInPlace = event.defaultPrevented;
      // jsdom cannot load a new document; stop it from trying.
      event.preventDefault();
    };
    window.addEventListener("click", recordClick);

    try {
      await userEvent.click(home);
    } finally {
      window.removeEventListener("click", recordClick);
    }

    expect(home).toHaveAttribute("href", "/");
    expect(handledInPlace).toBe(false);
  });
});
