import fs from "node:fs";
import path from "node:path";

import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

import {
  landingByRole,
  menuForRole,
  navigation,
  navigationLabel,
} from "../src/app/navigation";
import { authUsers, startSignedIn } from "./auth-session";
import type { AuthRole } from "./auth-session";

type Destination = keyof typeof navigation;
type HeadingName = string | RegExp;

const roles = Object.keys(authUsers) as AuthRole[];
const deniedHeading = "Você não tem acesso a esta página";

// A destination's level-1 heading is its menu label, except for these.
const headingOverrides: Record<string, HeadingName> = {
  // Greets by the hour in Recife.
  dashboard: /^(Bom dia|Boa tarde|Boa noite)$/,
};

type SubRoute = {
  /** As declared in src/app/router.tsx. */
  route: string;
  /** The destination whose roles apply. */
  destination: Destination;
  heading: HeadingName;
  open: (page: Page) => Promise<unknown>;
  /** A denied role types the address, whatever an allowed role does to get there. */
  address: string;
  /** What only the loaded record shows. */
  loaded?: (page: Page) => Promise<unknown>;
};

const sampleOrder = "3b7e1c52-9a04-4d6b-8f21-5c0e7a91d101";
const sampleTriage = "3b7e1c52-9a04-4d6b-8f21-5c0e7a91d001";
const sampleContractTriage = "3b7e1c52-9a04-4d6b-8f21-5c0e7a91d006";

const subRoutes: SubRoute[] = [
  {
    route: "clientes/:code",
    destination: "customers",
    heading: "Obras Pitanga Ltda",
    address: "/clientes/EX-C-9001",
    open: (page) => page.goto("/clientes/EX-C-9001"),
  },
  {
    route: "clientes/:code/historico",
    destination: "customers",
    heading: "Obras Pitanga Ltda",
    address: "/clientes/EX-C-9001/historico",
    open: (page) => page.goto("/clientes/EX-C-9001/historico"),
    loaded: (page) =>
      expect(
        page.getByRole("navigation", { name: "Navegação estrutural" }),
      ).toBeVisible(),
  },
  {
    route: "pedidos/:id",
    destination: "orders",
    // The seller sees the editor.
    heading: /^Pedido( em montagem)?$/,
    address: `/pedidos/${sampleOrder}`,
    open: (page) => page.goto(`/pedidos/${sampleOrder}`),
    // The heading also shows while loading and on error.
    loaded: (page) =>
      expect(
        page.getByRole("main").getByText("Construtora Maracatu").first(),
      ).toBeVisible(),
  },
  {
    route: "triagem/:id",
    destination: "triage",
    heading: "Resultado da triagem",
    address: `/triagem/${sampleTriage}`,
    open: (page) => page.goto(`/triagem/${sampleTriage}`),
    loaded: (page) =>
      expect(
        page
          .getByRole("main")
          .getByText("Pedido de Compra 0412-2026 - Construtora Maracatu.pdf")
          .first(),
      ).toBeVisible(),
  },
  {
    route: "triagem/:id/contrato",
    destination: "contracts",
    heading: "Conferir contrato proposto",
    address: `/triagem/${sampleContractTriage}/contrato`,
    // The sample proposal exists only in memory, after it is asked for.
    open: async (page) => {
      await page.goto(`/triagem/${sampleContractTriage}`);
      await page.getByRole("button", { name: "Propor cadastro" }).click();
    },
    loaded: (page) =>
      expect(page.getByText("Proposta não encontrada.")).toHaveCount(0),
  },
];

const targets = [
  ...Object.entries(navigation).map(([destination, entry]) => ({
    destination: destination as Destination,
    name: entry.path,
    address: entry.path,
    open: (page: Page) => page.goto(entry.path),
    heading: (role: AuthRole) =>
      headingOverrides[destination] ?? navigationLabel(entry, role),
    loaded: undefined,
  })),
  ...subRoutes.map((subRoute) => ({
    destination: subRoute.destination,
    name: subRoute.route,
    address: subRoute.address,
    open: subRoute.open,
    heading: () => subRoute.heading,
    loaded: subRoute.loaded,
  })),
];

function pageHeading(page: Page, name: HeadingName) {
  return page.getByRole("heading", { level: 1, name, exact: true });
}

for (const target of targets) {
  const allowedRoles: readonly AuthRole[] =
    navigation[target.destination].roles;

  for (const role of roles) {
    if (allowedRoles.includes(role)) {
      test(`${role} opens ${target.name}`, async ({ page }) => {
        await startSignedIn(page, role);
        await target.open(page);

        await expect(pageHeading(page, target.heading(role))).toBeVisible();
        await target.loaded?.(page);
        await expect(pageHeading(page, deniedHeading)).toHaveCount(0);
      });
      continue;
    }

    test(`${role} is denied ${target.name}`, async ({ page }) => {
      await startSignedIn(page, role);
      await page.goto(target.address);

      await expect(pageHeading(page, deniedHeading)).toBeVisible();
      await expect(pageHeading(page, target.heading(role))).toHaveCount(0);
      await expect(
        page.getByRole("link", { name: "Ir para a página inicial" }),
      ).toHaveAttribute("href", landingByRole[role]);

      // Compared by address: a menu entry may also show a counter.
      const links = page
        .getByRole("navigation", { name: "Menu principal" })
        .getByRole("link");
      await expect
        .poll(() =>
          links.evaluateAll((items) =>
            items.map((item) => item.getAttribute("href")),
          ),
        )
        .toEqual(menuForRole(role).map((entry) => entry.path));
    });
  }
}

test("overrides headings only for destinations that exist", () => {
  expect(Object.keys(navigation)).toEqual(
    expect.arrayContaining(Object.keys(headingOverrides)),
  );
});

test("covers every route of the router that takes a parameter", () => {
  const router = fs.readFileSync(
    path.join(process.cwd(), "src/app/router.tsx"),
    "utf8",
  );
  const declared = [...router.matchAll(/path:\s*"([^"]*:[^"]*)"/g)].map(
    (match) => match[1],
  );

  expect(subRoutes.map((subRoute) => subRoute.route).sort()).toEqual(
    declared.sort(),
  );
});
