import { useQuery } from "@tanstack/react-query";

import {
  ContractsQueryResult,
  SampleDataNotice,
} from "@/features/contracts/components/contracts-states";
import { ContractNotices } from "@/features/contracts/components/contract-notices";
import { ContractsSummary } from "@/features/contracts/components/contracts-summary";
import { ContractsTable } from "@/features/contracts/components/contracts-table";
import { contractsQueryOptions } from "@/features/contracts/queries/contracts-queries";
import { formatCivilDate } from "@/shared/lib/civil-date";
import { useRecifeDate } from "@/shared/lib/use-recife-date";
import { PageHeading } from "@/shared/ui/page-heading";

import { useContractsSource } from "../contracts-source";
import { useNoticesSource } from "../notices-source";
import { navigation } from "../navigation";

/** The manager's contracts with the server's notice situation (US-021). */
export function ContractsPage() {
  const source = useContractsSource();
  const noticesSource = useNoticesSource("MANAGER");
  const contracts = useQuery(contractsQueryOptions(source));
  const today = useRecifeDate();
  // A failed request may still hold the list of an earlier one.
  const asOf = contracts.isError ? undefined : contracts.data?.asOf;

  return (
    <div className="flex flex-col gap-6">
      <PageHeading
        eyebrow={`Contratos · situação em ${formatCivilDate(asOf ?? today)}`}
        title={navigation.contracts.label}
        subtitle="Contratos de fornecimento ordenados pela data limite de aviso, para decidir cada renovação a tempo."
      />
      {source.kind === "example" ? <SampleDataNotice /> : null}
      {source.kind === noticesSource.kind ? (
        <ContractNotices source={noticesSource} role="MANAGER" />
      ) : null}
      <ContractsQueryResult query={contracts}>
        {(list) => (
          <>
            <ContractsSummary list={list} />
            <ContractsTable list={list} />
          </>
        )}
      </ContractsQueryResult>
    </div>
  );
}
