import { useQuery } from "@tanstack/react-query";

import {
  QueryResult,
  SampleUsersNotice,
} from "@/features/users/components/users-states";
import { UsersTable } from "@/features/users/components/users-table";
import { usersQueryOptions } from "@/features/users/queries/users-queries";
import { PageHeading } from "@/shared/ui/page-heading";

import { navigation } from "../navigation";
import { useUsersSource } from "../users-source";

/** The administrator's read-only list of portal accounts. */
export function UsersPage() {
  const source = useUsersSource();
  const users = useQuery(usersQueryOptions(source));

  return (
    <div className="flex flex-col gap-6">
      <PageHeading
        eyebrow="Administração · acessos"
        title={navigation.users.label}
        subtitle="Quem pode entrar no portal e com qual perfil."
      />
      {source.kind === "example" ? <SampleUsersNotice /> : null}
      <QueryResult query={users}>
        {(data) => <UsersTable users={data.users} />}
      </QueryResult>
    </div>
  );
}
