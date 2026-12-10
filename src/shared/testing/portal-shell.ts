import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

/**
 * The desktop menu starts collapsed. Tests that look inside it, and are not
 * about collapsing it, start as a person who left it open.
 */
export function keepPortalMenuOpen() {
  localStorage.setItem("distrilux.menu", "open");
}

/** Queries inside the desktop menu: destinations, theme and account. */
export function portalMenu() {
  return within(screen.getByRole("complementary"));
}

/** The account of the signed-in user in the desktop menu. */
export function accountButton() {
  return portalMenu().getByRole("button", { name: /@/ });
}

/** Opens the account, unless it is open already, and returns its Sair button. */
export async function openAccount() {
  const account = accountButton();
  if (account.getAttribute("aria-expanded") !== "true") {
    await userEvent.click(account);
  }
  return portalMenu().getByRole("button", { name: "Sair" });
}

/**
 * The visible label of a menu link, without the count beside it: the count
 * is decorative and its words are hidden for screen readers only.
 */
export function menuEntryLabel(link: HTMLElement) {
  const copy = link.cloneNode(true) as HTMLElement;
  for (const extra of copy.querySelectorAll('.sr-only, [aria-hidden="true"]'))
    extra.remove();
  return copy.textContent.trim();
}
