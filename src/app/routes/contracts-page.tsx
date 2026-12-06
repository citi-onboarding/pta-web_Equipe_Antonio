import { useQuery } from "@tanstack/react-query";

import {
  ContractsQueryResult,
  SampleDataNotice,
} from "@/features/contracts/components/contracts-states";
import { ContractsTable } from "@/features/contracts/components/contracts-table";
import { contractsQueryOptions } from "@/features/contracts/queries/contracts-queries";
import { PageHeading } from "@/shared/ui/page-heading";

import { useContractsSource } from "../contracts-source";
import { navigation } from "../navigation";

/** The manager's contracts with the server's notice situation (US-021). */
export function ContractsPage() {
  const source = useContractsSource();
  const contracts = useQuery(contractsQueryOptions(source));

  return (
    <div className="flex flex-col gap-6">
      <PageHeading title={navigation.contracts.label} />
      {source.kind === "example" ? <SampleDataNotice /> : null}
      <ContractsQueryResult query={contracts}>
        {(list) => <ContractsTable list={list} />}
      </ContractsQueryResult>
    </div>
  );
}
