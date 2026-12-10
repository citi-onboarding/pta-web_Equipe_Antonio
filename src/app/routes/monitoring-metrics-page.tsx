import { useQuery } from "@tanstack/react-query";
import { useId, useState } from "react";

import {
  QueryResult,
  SampleDataNotice,
} from "@/features/sales-dashboard/components/data-states";
import { ChurnContactsCard } from "@/features/monitoring-metrics/components/churn-contacts-card";
import { CreditCard } from "@/features/monitoring-metrics/components/credit-card";
import { MeasuredSources } from "@/features/monitoring-metrics/components/measured-sources";
import { PeriodFilter } from "@/features/monitoring-metrics/components/period-filter";
import { PortalShareCard } from "@/features/monitoring-metrics/components/portal-share-card";
import { TriageCorrectionsCard } from "@/features/monitoring-metrics/components/triage-corrections-card";
import {
  monthLabel,
  monthOfDay,
} from "@/features/monitoring-metrics/lib/month-range";
import { periodSubtitle } from "@/features/monitoring-metrics/lib/period-subtitle";
import { monitoringMetricsQueryOptions } from "@/features/monitoring-metrics/queries/monitoring-metrics-queries";
import type {
  MonitoringMetrics,
  MonitoringMonth,
  MonitoringPeriod,
} from "@/features/monitoring-metrics/types/monitoring-metrics";
import { ApiError } from "@/shared/lib/api/errors";
import { useRecifeDate } from "@/shared/lib/use-recife-date";
import { PageHeading } from "@/shared/ui/page-heading";
import { SectionHeading } from "@/shared/ui/section-heading";
import { StatusChip } from "@/shared/ui/status-chip";

import { landingByRole } from "../navigation";
import type { PortalRole } from "../navigation";
import { useMonitoringMetricsSource } from "../monitoring-metrics-source";
import { AccessDeniedPage } from "./access-denied-page";

function hasNoData(month: MonitoringMonth) {
  return (
    month.portalShare === null &&
    month.credit === null &&
    month.triageCorrections === null &&
    month.churnContacts === null
  );
}

/** The earliest of the sources a block reads, or null when none was measured. */
function earliest(...days: (string | null)[]) {
  const given = days.filter((day): day is string => day !== null).sort();
  return given[0] ?? null;
}

function MonthSection({
  month,
  measuredSince,
}: {
  month: MonitoringMonth;
  measuredSince: MonitoringMetrics["measuredSince"];
}) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <SectionHeading id={headingId} title={monthLabel(month.month)} />
        {month.coverage === "partial" ? (
          <StatusChip tone="neutral" label="Mês em andamento" icon="clock" />
        ) : null}
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <PortalShareCard
          share={month.portalShare}
          erpCountSince={measuredSince.erpOrderCount}
          ordersSince={measuredSince.orders}
        />
        <CreditCard
          credit={month.credit}
          measuredSince={measuredSince.orders}
        />
        <TriageCorrectionsCard
          triage={month.triageCorrections}
          measuredSince={earliest(
            measuredSince.orderImports,
            measuredSince.contractCorrections,
          )}
        />
        <ChurnContactsCard
          contacts={month.churnContacts}
          measuredSince={measuredSince.churnContacts}
        />
      </div>
    </section>
  );
}

export function MonitoringMetricsPage({ role }: { role: PortalRole }) {
  const source = useMonitoringMetricsSource();
  const currentMonth = monthOfDay(useRecifeDate());
  const [applied, setApplied] = useState<MonitoringPeriod>();
  const query = useQuery(monitoringMetricsQueryOptions(source, applied));

  if (
    query.isError &&
    query.error instanceof ApiError &&
    query.error.status === 403
  ) {
    return <AccessDeniedPage homePath={landingByRole[role]} />;
  }

  const data = query.isError ? undefined : query.data;
  const period =
    applied ?? (data ? { from: data.from, to: data.to } : undefined);
  const invalidPeriod =
    query.error instanceof ApiError && query.error.status === 400;

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeading
        title="Métricas de acompanhamento"
        subtitle={data ? periodSubtitle(data) : undefined}
      />
      {source.kind === "example" ? <SampleDataNotice /> : null}
      {period ? (
        <PeriodFilter
          key={`${period.from}-${period.to}`}
          period={period}
          currentMonth={currentMonth}
          onApply={setApplied}
        />
      ) : null}
      <QueryResult
        query={query}
        errorMessage={
          invalidPeriod
            ? "Período inválido."
            : "Não foi possível carregar as métricas."
        }
      >
        {(metrics) => (
          <div className="flex flex-col gap-8">
            <p className="font-display font-semibold tabular-nums">
              {`Pedidos aguardando o financeiro agora: ${metrics.pendingFinanceNow}`}
            </p>
            {/* Since when each source is measured matters most when the
                period has no data at all. */}
            <MeasuredSources measuredSince={metrics.measuredSince} />
            {metrics.months.every(hasNoData) ? (
              <p role="status" className="text-ink-muted">
                Nenhum dado neste período.
              </p>
            ) : (
              [...metrics.months]
                .sort((first, second) =>
                  second.month.localeCompare(first.month),
                )
                .map((month) => (
                  <MonthSection
                    key={month.month}
                    month={month}
                    measuredSince={metrics.measuredSince}
                  />
                ))
            )}
          </div>
        )}
      </QueryResult>
    </div>
  );
}
