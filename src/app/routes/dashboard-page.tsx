import { useQuery } from "@tanstack/react-query";
import { useId, useState } from "react";

import {
  ErrorState,
  LoadingState,
  SampleDataNotice,
} from "@/features/sales-dashboard/components/data-states";
import { OverdueCustomersTable } from "@/features/sales-dashboard/components/overdue-customers-table";
import { TabPanel, Tabs } from "@/features/sales-dashboard/components/tabs";
import { WeekNavigation } from "@/features/sales-dashboard/components/week-navigation";
import {
  RevenueBreakdowns,
  RevenueCards,
} from "@/features/sales-dashboard/components/weekly-revenue-view";
import { EARLIEST_WEEK_START } from "@/features/sales-dashboard/lib/week-limits";
import {
  overdueCustomersQueryOptions,
  weeklyRevenueQueryOptions,
} from "@/features/sales-dashboard/queries/sales-dashboard-queries";
import { addDays } from "@/shared/lib/civil-date";
import type { CivilDate } from "@/shared/lib/civil-date";
import { Card } from "@/shared/ui/card";
import { PageHeading } from "@/shared/ui/page-heading";

import { navigation } from "../navigation";
import { useSalesDashboardSource } from "../sales-dashboard-source";

const tabs = [
  { id: "week", label: "Semana" },
  { id: "overdue", label: "Clientes em atraso" },
] as const;

type TabId = (typeof tabs)[number]["id"];

/** `weekStart` undefined means the last closed week, as the API decides. */
type WeekSelection = { weekStart?: CivilDate; latest?: CivilDate };

export function DashboardPage() {
  const source = useSalesDashboardSource();
  const idPrefix = useId();
  const [tab, setTab] = useState<TabId>("week");
  const [selection, setSelection] = useState<WeekSelection>({});
  const weekly = useQuery(
    weeklyRevenueQueryOptions(source, selection.weekStart),
  );
  const overdue = useQuery(overdueCustomersQueryOptions(source));

  const shownWeekStart = selection.weekStart ?? weekly.data?.week.start;
  const latest =
    selection.latest ?? (selection.weekStart ? undefined : shownWeekStart);

  function goToPreviousWeek() {
    if (!shownWeekStart) return;
    setSelection({ weekStart: addDays(shownWeekStart, -7), latest });
  }

  function goToNextWeek() {
    if (!selection.weekStart) return;
    const next = addDays(selection.weekStart, 7);
    setSelection({ weekStart: next === latest ? undefined : next, latest });
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeading title={navigation.dashboard.label} />
      {source.kind === "example" ? <SampleDataNotice /> : null}
      <div>
        <Tabs
          label="Painel do comercial"
          idPrefix={idPrefix}
          tabs={tabs}
          selected={tab}
          onSelect={setTab}
        />
        {tab === "week" ? (
          <TabPanel idPrefix={idPrefix} id="week">
            <div className="flex flex-col gap-4">
              <WeekNavigation
                weekStart={shownWeekStart}
                previousDisabled={
                  !shownWeekStart || shownWeekStart <= EARLIEST_WEEK_START
                }
                nextDisabled={
                  !selection.weekStart || selection.weekStart === latest
                }
                onPrevious={goToPreviousWeek}
                onNext={goToNextWeek}
              />
              <div className="grid gap-4 sm:grid-cols-3">
                {weekly.isError ? (
                  <div className="sm:col-span-2">
                    <ErrorState onRetry={() => void weekly.refetch()} />
                  </div>
                ) : weekly.data ? (
                  <RevenueCards revenue={weekly.data} />
                ) : (
                  <div className="sm:col-span-2">
                    <LoadingState />
                  </div>
                )}
                <Card title="Clientes em atraso">
                  {overdue.isError ? (
                    <ErrorState onRetry={() => void overdue.refetch()} />
                  ) : overdue.data ? (
                    <p className="text-2xl font-semibold tabular-nums">
                      {overdue.data.customers.length}
                    </p>
                  ) : (
                    <LoadingState />
                  )}
                </Card>
              </div>
              {weekly.data && !weekly.isError ? (
                <RevenueBreakdowns revenue={weekly.data} />
              ) : null}
            </div>
          </TabPanel>
        ) : (
          <TabPanel idPrefix={idPrefix} id="overdue">
            {overdue.isError ? (
              <ErrorState onRetry={() => void overdue.refetch()} />
            ) : overdue.data ? (
              <OverdueCustomersTable overdue={overdue.data} showSeller />
            ) : (
              <LoadingState />
            )}
          </TabPanel>
        )}
      </div>
    </div>
  );
}
