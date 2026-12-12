import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { ChurnRiskFilters } from "@/features/churn-risk/components/churn-risk-filters";
import type { RiskBandFilter } from "@/features/churn-risk/components/churn-risk-filters";
import { ChurnRiskTable } from "@/features/churn-risk/components/churn-risk-table";
import { RevenueAtStakeCard } from "@/features/churn-risk/components/revenue-at-stake-card";
import { sortRiskCustomers } from "@/features/churn-risk/lib/risk-sort";
import type { RiskSort } from "@/features/churn-risk/lib/risk-sort";
import { forgetLegacyContactOverrides } from "@/features/churn-risk/lib/legacy-contact-overrides";
import { churnRiskQueryOptions } from "@/features/churn-risk/queries/churn-risk-queries";
import type {
  ChurnContact,
  ChurnContactCleared,
  ChurnRiskCustomer,
  ChurnRiskList,
} from "@/features/churn-risk/types/churn-risk";
import {
  QueryResult,
  SampleDataNotice,
} from "@/features/sales-dashboard/components/data-states";
import { formatCivilDayMonth } from "@/shared/lib/civil-date";
import { PageHeading } from "@/shared/ui/page-heading";
import { Toast } from "@/shared/ui/toast";

import { useChurnRiskSource } from "../churn-risk-source";
import { navigation } from "../navigation";

type ContactFailure = { code: string; action: "mark" | "unmark" };

const failureText: Record<ContactFailure["action"], string> = {
  mark: "Não foi possível marcar o contato. Tente de novo.",
  unmark: "Não foi possível desmarcar o contato. Tente de novo.",
};

/** Shows the customer with this contact time in the cached list. */
function withContact(
  current: ChurnRiskList | undefined,
  code: string,
  contactedAt: string | null,
): ChurnRiskList | undefined {
  return current
    ? {
        ...current,
        customers: current.customers.map((customer) =>
          customer.customerCode === code
            ? { ...customer, contactedAt }
            : customer,
        ),
      }
    : current;
}

type ContactMutationVariables = {
  code: string;
  companyName: string;
  queryKey: ReturnType<typeof churnRiskQueryOptions>["queryKey"];
};

const PAGE_SUBTITLE =
  "Clientes ativos que saíram do próprio ritmo de compra. Registre quando o vendedor falar com eles: a barra abaixo mostra quanto do faturamento em jogo já tem contato.";

export function AtRiskCustomersPage({
  role,
  userId,
}: {
  role: "MANAGER" | "SELLER";
  userId: string;
}) {
  const source = useChurnRiskSource(role, userId);
  const queryClient = useQueryClient();
  const options = churnRiskQueryOptions(source, role, userId);
  const list = useQuery(options);
  const [seller, setSeller] = useState("");
  const [band, setBand] = useState<RiskBandFilter>("all");
  const [sort, setSort] = useState<RiskSort>("risk");
  const [failure, setFailure] = useState<ContactFailure | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const inFlight = useRef(false);

  useEffect(() => {
    forgetLegacyContactOverrides();
  }, []);

  const dismissToast = useCallback(() => {
    setToastMessage(null);
  }, []);

  const contact = useMutation<
    ChurnContact,
    Error,
    ContactMutationVariables,
    { previous: ChurnRiskList | undefined }
  >({
    networkMode: "always",
    retry: false,
    mutationFn: ({ code }) => source.markContact(code),
    onMutate: async ({ code, queryKey }) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<ChurnRiskList>(queryKey);
      const optimisticAt = new Date().toISOString();
      queryClient.setQueryData<ChurnRiskList>(queryKey, (current) =>
        current
          ? {
              ...current,
              customers: current.customers.map((customer) =>
                customer.customerCode === code
                  ? { ...customer, contactedAt: optimisticAt }
                  : customer,
              ),
            }
          : current,
      );
      return { previous };
    },
    onSuccess: async (mark, { code, companyName, queryKey }) => {
      await queryClient.cancelQueries({ queryKey });
      queryClient.setQueryData<ChurnRiskList>(queryKey, (current) =>
        current
          ? {
              ...current,
              customers: current.customers.map((customer) =>
                customer.customerCode === code
                  ? { ...customer, contactedAt: mark.contactedAt }
                  : customer,
              ),
            }
          : current,
      );
      setFailure(null);
      setToastMessage(`Contato registrado: ${companyName}.`);
    },
    onError: (_error, { code, queryKey }, context) => {
      if (context?.previous)
        queryClient.setQueryData(queryKey, context.previous);
      setFailure({ code, action: "mark" });
    },
    onSettled: () => {
      inFlight.current = false;
    },
  });

  // Like the mark after S3-41-A2: an offline click fails at once instead of
  // waiting to be replayed on reconnect.
  const uncontact = useMutation<
    ChurnContactCleared,
    Error,
    ContactMutationVariables,
    { previous: ChurnRiskList | undefined }
  >({
    networkMode: "always",
    retry: false,
    mutationFn: ({ code }) => source.unmarkContact(code),
    onMutate: async ({ code, queryKey }) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<ChurnRiskList>(queryKey);
      queryClient.setQueryData<ChurnRiskList>(queryKey, (current) =>
        withContact(current, code, null),
      );
      return { previous };
    },
    onSuccess: async (_cleared, { companyName, queryKey }) => {
      setFailure(null);
      setToastMessage(`Contato desmarcado: ${companyName}.`);
      await queryClient.invalidateQueries({ queryKey });
    },
    onError: (_error, { code, queryKey }, context) => {
      if (context?.previous)
        queryClient.setQueryData(queryKey, context.previous);
      setFailure({ code, action: "unmark" });
    },
    onSettled: () => {
      inFlight.current = false;
    },
  });

  const handleContact = (customer: ChurnRiskCustomer) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setFailure(null);
    const variables = {
      code: customer.customerCode,
      companyName: customer.companyName,
      queryKey: options.queryKey,
    };
    if (customer.contactedAt !== null) uncontact.mutate(variables);
    else contact.mutate(variables);
  };

  const customers = list.data?.customers ?? [];
  const sellers = new Set(
    customers
      .map((customer) => customer.seller)
      .filter((name) => name.trim() !== ""),
  );
  const activeSeller = sellers.has(seller) ? seller : "";
  const portfolio =
    role === "MANAGER" && activeSeller
      ? customers.filter((customer) => customer.seller === activeSeller)
      : customers;
  const counts =
    role === "MANAGER" && activeSeller
      ? {
          high: portfolio.filter((customer) => customer.band === "high").length,
          medium: portfolio.filter((customer) => customer.band === "medium")
            .length,
        }
      : (list.data?.counts ?? { high: 0, medium: 0 });
  const contactedCount = portfolio.filter(
    (customer) => customer.contactedAt !== null,
  ).length;
  const banded =
    band === "all"
      ? portfolio
      : portfolio.filter((customer) => customer.band === band);
  const visible = useMemo(
    () => sortRiskCustomers(banded, sort),
    [banded, sort],
  );

  const scoredOn = list.isError ? undefined : list.data?.scoredOn;
  const eyebrow = scoredOn
    ? `Ritmo de compra · calculado em ${formatCivilDayMonth(scoredOn)}`
    : "Ritmo de compra";

  return (
    <div className="flex flex-col gap-6">
      <PageHeading
        eyebrow={eyebrow}
        title={navigation.atRiskCustomers.label}
        subtitle={PAGE_SUBTITLE}
      />
      {source.kind === "example" ? <SampleDataNotice /> : null}
      <QueryResult
        query={list}
        errorMessage="Não foi possível carregar os clientes em risco"
        retryLabel="Tentar de novo"
      >
        {(data) => (
          <>
            {data.source === "days_rule" ? (
              <p
                role="note"
                className="bg-warn-bg text-warn self-start rounded-md px-3 py-2 text-sm font-semibold"
              >
                Nota provisória: dias sem comprar
              </p>
            ) : null}
            <RevenueAtStakeCard customers={visible} />
            <ChurnRiskFilters
              customers={customers}
              role={role}
              seller={activeSeller}
              band={band}
              sort={sort}
              counts={counts}
              portfolioCount={portfolio.length}
              contactedCount={contactedCount}
              onSellerChange={setSeller}
              onBandChange={setBand}
              onSortChange={setSort}
            />
            {customers.length === 0 ? (
              <p className="text-ink-muted">
                Nenhum cliente em risco no momento.
              </p>
            ) : visible.length === 0 ? (
              <p className="text-ink-muted">
                Nenhum cliente em risco para os filtros selecionados.
              </p>
            ) : (
              <ChurnRiskTable
                customers={visible}
                role={role}
                pendingCode={
                  contact.isPending
                    ? (contact.variables?.code ?? null)
                    : uncontact.isPending
                      ? (uncontact.variables?.code ?? null)
                      : null
                }
                errorCode={failure?.code ?? null}
                errorText={failure ? failureText[failure.action] : undefined}
                onContact={handleContact}
                asOf={data.asOf}
              />
            )}
          </>
        )}
      </QueryResult>
      <Toast message={toastMessage} onDismiss={dismissToast} />
    </div>
  );
}
