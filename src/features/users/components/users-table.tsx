import { DataTable } from "@/shared/ui/data-table";

import type { User, UserRole } from "../types/users";

const roleLabel = {
  SELLER: "Vendedor",
  MANAGER: "Gerente",
  FINANCE: "Financeiro",
  ADMIN: "Administrador",
} satisfies Record<UserRole, string>;

function SellerCode({ code }: { code: string | null }) {
  if (code !== null) return code;
  return (
    <>
      <span aria-hidden="true" className="text-ink-muted">
        —
      </span>
      <span className="sr-only">Sem código de vendedor</span>
    </>
  );
}

/** The accounts in the order received. */
export function UsersTable({ users }: { users: readonly User[] }) {
  if (users.length === 0) {
    return <p>Nenhum usuário cadastrado.</p>;
  }
  return (
    <DataTable
      label="Usuários do portal"
      rows={users}
      rowKey={(user) => user.id}
      columns={[
        { header: "E-mail", cell: (user) => user.email },
        { header: "Perfil", cell: (user) => roleLabel[user.role] },
        {
          header: "Código de vendedor",
          cell: (user) => <SellerCode code={user.sellerCode} />,
        },
      ]}
    />
  );
}
