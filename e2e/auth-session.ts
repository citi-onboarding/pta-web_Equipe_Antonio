import { expect } from "@playwright/test";
import type { Page, Route } from "@playwright/test";

export const authUsers = {
  SELLER: {
    id: "3f2c1e4a-8b7d-4c6e-9a1f-2b3c4d5e6f70",
    email: "seller@example.test",
    role: "SELLER",
  },
  MANAGER: {
    id: "3f2c1e4a-8b7d-4c6e-9a1f-2b3c4d5e6f71",
    email: "manager@example.test",
    role: "MANAGER",
  },
  FINANCE: {
    id: "3f2c1e4a-8b7d-4c6e-9a1f-2b3c4d5e6f72",
    email: "finance@example.test",
    role: "FINANCE",
  },
  ADMIN: {
    id: "3f2c1e4a-8b7d-4c6e-9a1f-2b3c4d5e6f73",
    email: "admin@example.test",
    role: "ADMIN",
  },
} as const;

export type AuthRole = keyof typeof authUsers;
export const authPassword = "test-password";
export const sessionStorageKey = "distrilux-session-token";

export function tokenFor(role: AuthRole) {
  return `test-token-${role.toLowerCase()}`;
}

export function apiCorsHeaders(route: Route) {
  return {
    "Access-Control-Allow-Origin":
      route.request().headers()["origin"] ?? "http://127.0.0.1:4173",
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Content-Type": "application/json",
    Vary: "Origin",
  };
}

export async function fulfillApi(route: Route, status: number, body: unknown) {
  await route.fulfill({
    status,
    headers: apiCorsHeaders(route),
    body: JSON.stringify(body),
  });
}

export async function installErpStatusApi(
  page: Page,
  lastSucceededAt: string | null = null,
) {
  const authorization: (string | undefined)[] = [];
  await page.route("**/api/v1/erp-sync/status", async (route) => {
    const request = route.request();
    if (request.method() === "OPTIONS") {
      await route.fulfill({ status: 204, headers: apiCorsHeaders(route) });
      return;
    }

    const bearer = request.headers()["authorization"];
    authorization.push(bearer);
    if (!bearer?.startsWith("Bearer ")) {
      await fulfillApi(route, 401, { title: "Unauthorized" });
      return;
    }

    await fulfillApi(route, 200, {
      lastSucceededAt,
      lastAttemptAt: "2026-11-24T14:00:00Z",
      lastOutcome: "failed",
      lastFailureKind: "upstream",
      cooldownUntil: null,
    });
  });
  // The admin's synchronization page lists recent runs; none by default.
  await page.route("**/api/v1/erp-sync/runs**", async (route) => {
    if (route.request().method() === "OPTIONS") {
      await route.fulfill({ status: 204, headers: apiCorsHeaders(route) });
      return;
    }
    await fulfillApi(route, 200, {
      items: [],
      page: 1,
      pageSize: 10,
      total: 0,
    });
  });
  return authorization;
}

/**
 * Opens the account in the desktop menu or, on a narrow screen, in the drawer.
 * Returns its Sair button.
 */
export async function openAccount(page: Page) {
  await expect(page.getByRole("banner")).toBeVisible();
  const narrow = (page.viewportSize()?.width ?? 1280) < 768;
  const menu = narrow
    ? page.getByRole("dialog", { name: "Menu" })
    : page.getByRole("complementary");
  if (narrow && !(await menu.isVisible())) {
    await page.getByRole("button", { name: "Abrir menu" }).click();
  }
  const account = menu.getByRole("button", { name: /@/ });
  if ((await account.getAttribute("aria-expanded")) !== "true") {
    await account.click();
  }
  return menu.getByRole("button", { name: "Sair" });
}

type PortalOptions = {
  /** The desktop menu starts collapsed. Only its own tests start that way. */
  menu?: "open" | "collapsed";
};

export async function installAuthApi(
  page: Page,
  { menu = "open" }: PortalOptions = {},
) {
  if (menu === "open") {
    await page.addInitScript(() => {
      if (localStorage.getItem("distrilux.menu") === null) {
        localStorage.setItem("distrilux.menu", "open");
      }
    });
  }
  await installErpStatusApi(page);
  await page.route("**/api/v1/auth/**", async (route) => {
    const request = route.request();
    if (request.method() === "OPTIONS") {
      await route.fulfill({ status: 204, headers: apiCorsHeaders(route) });
      return;
    }

    const pathname = new URL(request.url()).pathname;
    if (pathname === "/api/v1/auth/me" && request.method() === "GET") {
      const role = (Object.keys(authUsers) as AuthRole[]).find(
        (candidate) =>
          request.headers()["authorization"] ===
          `Bearer ${tokenFor(candidate)}`,
      );
      await fulfillApi(
        route,
        role ? 200 : 401,
        role ? authUsers[role] : { title: "Unauthorized" },
      );
      return;
    }

    if (pathname === "/api/v1/auth/login" && request.method() === "POST") {
      const credentials = request.postDataJSON() as {
        email?: string;
        password?: string;
      };
      const role = (Object.keys(authUsers) as AuthRole[]).find(
        (candidate) => authUsers[candidate].email === credentials.email,
      );
      const accepted = role && credentials.password === authPassword;
      await fulfillApi(
        route,
        accepted ? 200 : 401,
        accepted
          ? { token: tokenFor(role), user: authUsers[role] }
          : { title: "Unauthorized" },
      );
      return;
    }

    if (pathname === "/api/v1/auth/logout" && request.method() === "POST") {
      await route.fulfill({ status: 204, headers: apiCorsHeaders(route) });
      return;
    }

    await fulfillApi(route, 404, { title: "Not Found" });
  });
}

// Replaces the default sign-out answer for one page and records the
// Authorization header of every sign-out request it receives.
export async function recordLogout(page: Page, status = 204) {
  const authorizations: (string | null)[] = [];
  await page.route("**/api/v1/auth/logout", async (route) => {
    const request = route.request();
    if (request.method() === "OPTIONS") {
      await route.fulfill({ status: 204, headers: apiCorsHeaders(route) });
      return;
    }

    authorizations.push(request.headers()["authorization"] ?? null);
    if (status === 204) {
      await route.fulfill({ status, headers: apiCorsHeaders(route) });
      return;
    }
    await fulfillApi(route, status, { title: "Problem", status });
  });
  return authorizations;
}

export async function startSignedIn(
  page: Page,
  role: AuthRole = "SELLER",
  options?: PortalOptions,
) {
  await installAuthApi(page, options);
  await page.addInitScript(
    ({ key, token }) => {
      if (!sessionStorage.getItem(key)) {
        sessionStorage.setItem(key, token);
      }
    },
    { key: sessionStorageKey, token: tokenFor(role) },
  );
  return authUsers[role];
}
