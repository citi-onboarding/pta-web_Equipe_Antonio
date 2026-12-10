import { queryOptions } from "@tanstack/react-query";

import type { UsersSource } from "../api/users-source";

/** The source kind keeps sample and real accounts apart in the cache. */
export function usersQueryOptions(source: UsersSource) {
  return queryOptions({
    queryKey: ["users", source.kind],
    queryFn: ({ signal }) => source.getUsers(signal),
  });
}
