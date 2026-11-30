import type { CustomerStatus } from "../types/customer-lookup";

type StatusPresentation = {
  label: string;
  tone: "ok" | "warn" | "bad";
};

export const customerStatusPresentation = {
  ATIVO: { label: "Ativo", tone: "ok" },
  BLOQUEADO: { label: "Bloqueado", tone: "bad" },
  INATIVO: { label: "Inativo", tone: "warn" },
} satisfies Record<CustomerStatus, StatusPresentation>;
