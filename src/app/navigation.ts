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
  metrics: {
    path: "/metricas",
    label: "Métricas",
    roles: ["MANAGER"],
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
  forwardedDocuments: {
    path: "/documentos-encaminhados",
    label: "Documentos encaminhados",
    roles: ["SELLER", "MANAGER", "FINANCE"],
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

type Destination = keyof typeof navigation;

// The order of the approved prototype. The permissions stay above: an entry
// listed here for a role that may not open it does not appear.
const menuOrder = {
  SELLER: [
    "customers",
    "orders",
    "triage",
    "forwardedDocuments",
    "atRiskCustomers",
    "overdueCustomers",
  ],
  MANAGER: [
    "dashboard",
    "metrics",
    "orders",
    "customers",
    "atRiskCustomers",
    "triage",
    "forwardedDocuments",
    "contracts",
    "financeQueue",
  ],
  FINANCE: [
    "customers",
    "orders",
    "dashboard",
    "financeQueue",
    "forwardedDocuments",
  ],
  ADMIN: ["users", "historyImport", "synchronization"],
} satisfies Record<PortalRole, readonly Destination[]>;

/** The destinations a role may open, in the order of its menu. */
export function menuForRole(role: PortalRole) {
  return menuOrder[role]
    .map((destination: Destination) => navigation[destination])
    .filter((entry) => (entry.roles as readonly PortalRole[]).includes(role));
}
