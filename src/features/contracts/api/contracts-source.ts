import type { ApiClient } from "@/shared/lib/api/create-client";

import type { ContractList } from "../types/contracts";
import { getExampleContracts } from "../lib/example-contracts";
import { getContracts } from "./get-contracts";

/** Where the contracts come from (VITE_CONTRACTS_SOURCE). */
export type ContractsSourceKind = "example" | "api";

export type ContractsSource = {
  kind: ContractsSourceKind;
  getContracts(): Promise<ContractList>;
};

/** Real contracts from the portal API, sent with the client's session token. */
export function createApiContractsSource(client: ApiClient): ContractsSource {
  return { kind: "api", getContracts: () => getContracts(client) };
}

/** Invented contracts, shown with the sample-data notice. */
export function createExampleContractsSource(
  now: () => number = Date.now,
): ContractsSource {
  return { kind: "example", getContracts: () => getExampleContracts(now()) };
}
