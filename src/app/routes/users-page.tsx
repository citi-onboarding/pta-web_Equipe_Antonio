import { PageHeading } from "@/shared/ui/page-heading";

import { navigation } from "../navigation";

/** The board's frame only: the API has no list of users yet (D6). */
export function UsersPage() {
  return (
    <PageHeading
      eyebrow="Administração · acessos"
      title={navigation.users.label}
      subtitle="Quem pode entrar no portal e com qual perfil."
    />
  );
}
