import { http, HttpResponse } from "msw";
import { afterEach, describe, expect, it } from "vitest";

import { createApiClient } from "@/shared/lib/api/create-client";
import { createQueryClient } from "@/shared/lib/query/create-query-client";
import { server } from "@/shared/testing/msw/server";

import { createApiSalesDashboardSource } from "../api/sales-dashboard-source";
import { isWeekNotCovered } from "../lib/week-coverage";
import { weeklyRevenueQueryOptions } from "../queries/sales-dashboard-queries";

const apiOrigin = "http://localhost:3001";
const weeklyUrl = `${apiOrigin}/api/v1/sales-dashboard/weekly-revenue`;
const clients: ReturnType<typeof createQueryClient>[] = [];

// The shared client keeps its retry policy (one retry); only the delay is
// removed so the retried request is observed quickly.
function queryClient() {
  const client = createQueryClient();
  client.setDefaultOptions({
    queries: { ...client.getDefaultOptions().queries, retryDelay: 0 },
  });
  clients.push(client);
  return client;
}

const source = () =>
  createApiSalesDashboardSource(
    createApiClient({
      baseUrl: apiOrigin,
      getAuthHeaders: () => ({ Authorization: "Bearer query-session-token" }),
    }),
  );

function countRequests(answer: () => Response) {
  const requests: string[] = [];
  server.use(
    http.get(weeklyUrl, ({ request }) => {
      requests.push(request.url);
      return answer();
    }),
  );
  return requests;
}

afterEach(() => {
  for (const client of clients.splice(0)) client.clear();
});

describe("weekly revenue query retries", () => {
  it("asks once for a week the API reports without data", async () => {
    const requests = countRequests(() =>
      HttpResponse.json(
        { status: 400, detail: "No data.", reason: "not_covered" },
        { status: 400 },
      ),
    );

    const failure = await queryClient()
      .fetchQuery(weeklyRevenueQueryOptions(source(), "2026-09-21"))
      .then(
        () => undefined,
        (error: unknown) => error as Error,
      );

    expect(failure && isWeekNotCovered(failure)).toBe(true);
    expect(requests).toHaveLength(1);
  });

  it("keeps the single retry for a server error", async () => {
    const requests = countRequests(() =>
      HttpResponse.json({ status: 500 }, { status: 500 }),
    );

    await expect(
      queryClient().fetchQuery(
        weeklyRevenueQueryOptions(source(), "2026-11-16"),
      ),
    ).rejects.toThrow();

    expect(requests).toHaveLength(2);
  });
});
