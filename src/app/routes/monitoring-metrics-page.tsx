import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import {
  QueryResult,
  SampleDataNotice,
} from "@/features/sales-dashboard/components/data-states";
import { MeasuredSources } from "@/features/monitoring-metrics/components/measured-sources";
import { MetricsHero } from "@/features/monitoring-metrics/components/metrics-hero";
import { MetricsSkeleton } from "@/features/monitoring-metrics/components/metrics-skeleton";
import { MonthDetails } from "@/features/monitoring-metrics/components/month-details";
import { PeriodFilter } from "@/features/monitoring-metrics/components/period-filter";
import { PortalAdoptionChart } from "@/features/monitoring-metrics/components/portal-adoption-chart";
import { QualityCard } from "@/features/monitoring-metrics/components/quality-card";
import { totalsOf } from "@/features/monitoring-metrics/lib/metric-insights";
import { monthOfDay } from "@/features/monitoring-metrics/lib/month-range";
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

function MetricsBody({ metrics }: { metrics: MonitoringMetrics }) {
  const noData = metrics.months.every(hasNoData);
  return (
    <div className="flex flex-col gap-6">
      {noData ? (
        <p role="status" className="mt-card mt-empty">
          Nenhum dado neste período.
        </p>
      ) : (
        <>
          <MetricsHero metrics={metrics} />
          <PortalAdoptionChart metrics={metrics} />
          <QualityCard totals={totalsOf(metrics.months)} />
          <MonthDetails months={metrics.months} />
        </>
      )}
      <footer className="mt-foot">
        {/* Required by the add-monitoring-metrics spec: the contact figures
            never claim that a contact caused a purchase. */}
        <p>
          Clientes que compraram depois do contato (até 90 dias). Isso não
          mostra que o contato causou a compra.
        </p>
        <p>{periodSubtitle(metrics)}</p>
        {/* Since when each source is measured matters most when the period
            has no data at all. */}
        <MeasuredSources measuredSince={metrics.measuredSince} />
      </footer>
    </div>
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
    <div className="mt-page">
      <PageHeading
        title="Métricas"
        eyebrow="Gerência"
        subtitle="Como o portal está sendo usado e como andam as decisões de crédito."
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
      {query.data === undefined && !query.isError ? (
        <MetricsSkeleton />
      ) : (
        <QueryResult
          query={query}
          errorMessage={
            invalidPeriod
              ? "Período inválido."
              : "Não foi possível carregar as métricas."
          }
        >
          {(metrics) => <MetricsBody metrics={metrics} />}
        </QueryResult>
      )}
    </div>
  );
}
