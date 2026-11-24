import type { PortalRole, PortalUser } from "./navigation";

export const previewRoleKey = "distrilux-preview-role";

export const previewProfiles = {
  SELLER: { name: "Patrícia", label: "Vendedor" },
  MANAGER: { name: "Fernanda", label: "Gerente" },
  FINANCE: { name: "Financeiro", label: "Financeiro" },
  ADMIN: { name: "Admin", label: "Admin" },
} satisfies Record<PortalRole, { name: string; label: string }>;

export function getPreviewUser(selection: string | null): PortalUser {
  const role =
    selection && Object.hasOwn(previewProfiles, selection)
      ? (selection as PortalRole)
      : "SELLER";

  return { name: previewProfiles[role].name, role };
}
