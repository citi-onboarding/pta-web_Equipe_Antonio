export type PortalRole = "SELLER" | "MANAGER" | "FINANCE" | "ADMIN";

export type PortalUser = {
  id: string;
  email: string;
  role: PortalRole;
};

type NavigationEntry = {
  path: string;
  label: string;
  sellerLabel?: string;
  roles: readonly PortalRole[];
};

export const navigation = {
  customers: {
    path: "/clientes",
    label: "Clientes",
    roles: ["SELLER", "MANAGER", "FINANCE"],
  },
  orders: {
    path: "/pedidos",
    label: "Pedidos",
    sellerLabel: "Meus pedidos",
    roles: ["SELLER", "MANAGER", "FINANCE"],
  },
  triage: {
    path: "/triagem",
    label: "Triagem",
    roles: ["SELLER", "MANAGER"],
  },
  dashboard: {
    path: "/painel",
    label: "Painel",
    roles: ["MANAGER", "FINANCE"],
  },
  atRiskCustomers: {
    path: "/clientes-em-risco",
    label: "Clientes em risco",
    roles: ["SELLER", "MANAGER"],
  },
  overdueCustomers: {
    path: "/clientes-em-atraso",
    label: "Clientes em atraso",
    roles: ["SELLER"],
  },
  contracts: {
    path: "/contratos",
    label: "Contratos",
    roles: ["MANAGER"],
  },
  financeQueue: {
    path: "/fila-do-financeiro",
    label: "Fila do financeiro",
    roles: ["FINANCE", "MANAGER"],
  },
  users: {
    path: "/usuarios",
    label: "Usuários",
    roles: ["ADMIN"],
  },
  historyImport: {
    path: "/carga-do-historico",
    label: "Carga do histórico",
    roles: ["ADMIN"],
  },
  synchronization: {
    path: "/sincronizacao",
    label: "Sincronização",
    roles: ["ADMIN"],
  },
} as const satisfies Record<string, NavigationEntry>;

export const landingByRole = {
  SELLER: navigation.customers.path,
  MANAGER: navigation.dashboard.path,
  FINANCE: navigation.dashboard.path,
  ADMIN: navigation.users.path,
} satisfies Record<PortalRole, string>;

export function navigationLabel(entry: NavigationEntry, role: PortalRole) {
  return role === "SELLER" ? (entry.sellerLabel ?? entry.label) : entry.label;
}

export function menuForRole(role: PortalRole) {
  return Object.values<NavigationEntry>(navigation).filter((entry) =>
    entry.roles.includes(role),
  );
}
