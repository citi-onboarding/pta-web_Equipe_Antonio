import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { SignInForm } from "../components/sign-in-form";

function renderForm(props: Partial<Parameters<typeof SignInForm>[0]> = {}) {
  const onSubmit = vi.fn();
  const view = render(<SignInForm onSubmit={onSubmit} {...props} />);
  return {
    ...view,
    onSubmit,
    email: () => screen.getByLabelText("E-mail"),
    password: () => screen.getByLabelText("Senha"),
    button: () => screen.getByRole("button", { name: /Entrar|Entrando…/ }),
  };
}

describe("SignInForm content", () => {
  it("shows the prototype heading, instruction, labelled fields, and the Entrar button", () => {
    const { email, password } = renderForm();

    expect(
      screen.getByRole("heading", { name: "Entrar no portal" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Use o e-mail e a senha da DistriLux."),
    ).toBeInTheDocument();
    expect(email()).toHaveAttribute("type", "email");
    expect(email()).toHaveAttribute("autocomplete", "username");
    expect(email()).toHaveAttribute("spellcheck", "false");
    expect(password()).toHaveAttribute("type", "password");
    expect(password()).toHaveAttribute("autocomplete", "current-password");
    expect(screen.getByRole("button", { name: "Entrar" })).toBeInTheDocument();
    expect(
      screen.getByRole("form", { name: "Entrar no portal" }),
    ).toHaveAttribute("novalidate");
  });
});

describe("SignInForm brand", () => {
  it("shows the DistriLux logo above the heading under a single accessible name", () => {
    renderForm();

    const logo = screen.getByRole("img", {
      name: "DistriLux, materiais elétricos",
    });
    const heading = screen.getByRole("heading", { name: "Entrar no portal" });
    expect(logo).toBeVisible();
    expect(screen.getAllByRole("img")).toEqual([logo]);
    expect(
      logo.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("uses the theme-aware logo with its approved proportions", () => {
    renderForm();

    const logo = screen.getByRole("img", {
      name: "DistriLux, materiais elétricos",
    });
    expect(logo).toHaveAttribute("viewBox", "0 0 291 64");
    expect(logo.querySelector(".fill-ink")).toBeInTheDocument();
    expect(logo.querySelector(".fill-azul")).toBeInTheDocument();
  });
});

describe("SignInForm keyboard use", () => {
  it("uses semantic field tokens", () => {
    const { email, password } = renderForm();

    for (const field of [email(), password()]) {
      expect(field).toHaveClass("border-line-forte", "bg-surface", "text-ink");
    }
  });

  it("moves from E-mail to Senha to Mostrar senha to Entrar with Tab", async () => {
    const user = userEvent.setup();
    const { email, password } = renderForm();

    await user.tab();
    expect(email()).toHaveFocus();
    await user.tab();
    expect(password()).toHaveFocus();
    await user.tab();
    expect(screen.getByRole("button", { name: "Mostrar senha" })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole("button", { name: "Entrar" })).toHaveFocus();
  });

  it("submits once with Enter in Senha, trimming the e-mail and keeping the password as typed", async () => {
    const user = userEvent.setup();
    const { email, password, onSubmit } = renderForm();

    await user.type(email(), "  fernanda@example.test  ");
    await user.type(password(), " segredo {enter}");

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveBeenCalledWith({
      email: "fernanda@example.test",
      password: " segredo ",
    });
  });

  it("submits once with Enter in E-mail", async () => {
    const user = userEvent.setup();
    const { email, password, onSubmit } = renderForm();

    await user.type(password(), "segredo");
    await user.type(email(), "fernanda@example.test{enter}");

    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it("prevents the browser's native form submission", async () => {
    const user = userEvent.setup();
    const { email, password } = renderForm();
    await user.type(email(), "fernanda@example.test");
    await user.type(password(), "segredo");

    const notCancelled = fireEvent.submit(
      screen.getByRole("form", { name: "Entrar no portal" }),
    );

    expect(notCancelled).toBe(false);
  });
});

describe("SignInForm validation", () => {
  it("flags both empty fields, links each message, and focuses E-mail", async () => {
    const user = userEvent.setup();
    const { email, password, onSubmit } = renderForm();

    await user.click(screen.getByRole("button", { name: "Entrar" }));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(email()).toHaveAttribute("aria-invalid", "true");
    expect(password()).toHaveAttribute("aria-invalid", "true");
    expect(email()).toHaveAccessibleDescription("Informe o e-mail.");
    expect(password()).toHaveAccessibleDescription("Informe a senha.");
    expect(screen.getByText("Informe o e-mail.")).toHaveClass("text-bad");
    expect(screen.getByText("Informe a senha.")).toHaveClass("text-bad");
    expect(email()).toHaveFocus();
  });

  it("flags an e-mail without e-mail format and focuses it", async () => {
    const user = userEvent.setup();
    const { email, password, onSubmit } = renderForm();

    await user.type(email(), "fernanda");
    await user.type(password(), "segredo");
    await user.click(screen.getByRole("button", { name: "Entrar" }));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(email()).toHaveAttribute("aria-invalid", "true");
    expect(email()).toHaveAccessibleDescription("Informe um e-mail válido.");
    expect(password()).not.toHaveAttribute("aria-invalid");
    expect(email()).toHaveFocus();
  });

  it("flags only the missing password and focuses Senha", async () => {
    const user = userEvent.setup();
    const { email, password, onSubmit } = renderForm();

    await user.type(email(), "fernanda@example.test");
    await user.click(screen.getByRole("button", { name: "Entrar" }));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(email()).not.toHaveAttribute("aria-invalid");
    expect(password()).toHaveAttribute("aria-invalid", "true");
    expect(password()).toHaveFocus();
  });

  it("clears the invalid marks once the fields are corrected and submitted again", async () => {
    const user = userEvent.setup();
    const { email, password, onSubmit } = renderForm();

    await user.click(screen.getByRole("button", { name: "Entrar" }));
    await user.type(email(), "fernanda@example.test");
    await user.type(password(), "segredo");
    await user.click(screen.getByRole("button", { name: "Entrar" }));

    expect(email()).not.toHaveAttribute("aria-invalid");
    expect(password()).not.toHaveAttribute("aria-invalid");
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });
});

describe("SignInForm progress and messages", () => {
  it("shows Entrando… as unavailable without the native disabled attribute", () => {
    const { button } = renderForm({ pending: true });

    expect(button()).toHaveTextContent("Entrando…");
    expect(button()).toHaveAttribute("aria-disabled", "true");
    expect(button()).not.toHaveAttribute("disabled");
  });

  it("shows the given message as an alert with a decorative icon and focuses it", () => {
    renderForm({ message: "E-mail ou senha incorretos" });

    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent(/^E-mail ou senha incorretos$/);
    expect(alert.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    expect(alert).toHaveFocus();
  });

  it("focuses the message again when the same message returns after a new attempt", () => {
    const { rerender, email } = renderForm({
      message: "E-mail ou senha incorretos",
    });
    const onSubmit = vi.fn();

    email().focus();
    rerender(<SignInForm onSubmit={onSubmit} message={null} pending />);
    rerender(
      <SignInForm onSubmit={onSubmit} message="E-mail ou senha incorretos" />,
    );

    expect(screen.getByRole("alert")).toHaveFocus();
  });
});

describe("SignInForm password visibility", () => {
  it("shows and hides the password with a toggle that never submits", async () => {
    const user = userEvent.setup();
    const { password, onSubmit } = renderForm();

    await user.type(password(), "segredo");
    const toggle = screen.getByRole("button", { name: "Mostrar senha" });
    expect(toggle).toHaveAttribute("type", "button");
    expect(toggle).toHaveAttribute("aria-pressed", "false");
    expect(toggle).toHaveAttribute("aria-controls", password().id);

    await user.click(toggle);
    expect(password()).toHaveAttribute("type", "text");
    expect(password()).toHaveValue("segredo");
    expect(toggle).toHaveAccessibleName("Ocultar senha");
    expect(toggle).toHaveAttribute("aria-pressed", "true");

    toggle.focus();
    await user.keyboard("{Enter}");
    expect(password()).toHaveAttribute("type", "password");
    expect(toggle).toHaveAccessibleName("Mostrar senha");
    expect(toggle).toHaveAttribute("aria-pressed", "false");

    await user.keyboard(" ");
    expect(password()).toHaveAttribute("type", "text");
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("keeps a visible password away from spelling, correction and capitalization", async () => {
    const user = userEvent.setup();
    const { email, password } = renderForm();
    const unassisted = (field: HTMLElement) => {
      expect(field).toHaveAttribute("spellcheck", "false");
      expect(field).toHaveAttribute("autocapitalize", "none");
      expect(field).toHaveAttribute("autocorrect", "off");
    };

    unassisted(email());
    unassisted(password());
    await user.click(screen.getByRole("button", { name: "Mostrar senha" }));
    expect(password()).toHaveAttribute("type", "text");
    unassisted(password());
  });

  it("masks the password again when the form is submitted", async () => {
    const user = userEvent.setup();
    const { email, password, onSubmit } = renderForm();

    await user.type(email(), "fernanda@distrilux.com.br");
    await user.type(password(), "segredo");
    await user.click(screen.getByRole("button", { name: "Mostrar senha" }));
    await user.click(screen.getByRole("button", { name: "Entrar" }));

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(password()).toHaveAttribute("type", "password");
    expect(
      screen.getByRole("button", { name: "Mostrar senha" }),
    ).toHaveAttribute("aria-pressed", "false");
  });

  it("keeps the typed password when a failure message arrives", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    const { rerender } = render(<SignInForm onSubmit={onSubmit} />);

    await user.type(screen.getByLabelText("Senha"), "errada");
    rerender(
      <SignInForm onSubmit={onSubmit} message="E-mail ou senha incorretos" />,
    );

    expect(screen.getByLabelText("Senha")).toHaveValue("errada");
    expect(screen.getByLabelText("Senha")).toHaveAttribute("type", "password");
    expect(screen.getByRole("alert")).toHaveFocus();
  });
});
