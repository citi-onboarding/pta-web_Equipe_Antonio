import { QueryClient } from "@tanstack/react-query";
import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";

import { createApiClient } from "@/shared/lib/api/create-client";
import { ApiContractError, ApiError } from "@/shared/lib/api/errors";
import { server } from "@/shared/testing/msw/server";

import { getHistoryLoadIssues } from "../api/get-history-load-issues";
import { getHistoryLoadReport } from "../api/get-history-load-report";
import {
  createApiHistoryLoadSource,
  createExampleHistoryLoadSource,
  type HistoryLoadSource,
} from "../api/history-load-source";
import {
  historyLoadIssuesQueryOptions,
  historyLoadReportQueryOptions,
} from "../queries/history-load-queries";
import {
  issuesFixture,
  ORDERS_FILE,
  pendingLine,
  reportFixture,
} from "./history-load-fixtures";

const apiOrigin = "http://localhost:3001";
const reportUrl = `${apiOrigin}/api/v1/history-load/report`;
const issuesUrl = `${apiOrigin}/api/v1/history-load/issues`;

type Received = { url: string; authorization: string | null };

const client = () =>
  createApiClient({
    baseUrl: apiOrigin,
    getAuthHeaders: () => ({ Authorization: "Bearer admin-token" }),
  });

describe("getHistoryLoadReport", () => {
  it("reads the summary with the session token", async () => {
    const received: Received[] = [];
    server.use(
      http.get(reportUrl, ({ request }) => {
        received.push({
          url: request.url,
          authorization: request.headers.get("Authorization"),
        });
        return HttpResponse.json(reportFixture);
      }),
    );

    await expect(getHistoryLoadReport(client())).resolves.toEqual(
      reportFixture,
    );
    expect(received).toEqual([
      { url: reportUrl, authorization: "Bearer admin-token" },
    ]);
  });

  it("accepts the report before any completed load", async () => {
    server.use(
      http.get(reportUrl, () => HttpResponse.json({ run: null, files: [] })),
    );

    await expect(getHistoryLoadReport(client())).resolves.toEqual({
      run: null,
      files: [],
    });
  });

  it("reports a server error with its status", async () => {
    server.use(
      http.get(reportUrl, () => HttpResponse.json({}, { status: 500 })),
    );

    const failure = await getHistoryLoadReport(client()).catch(
      (error: unknown) => error,
    );

    expect(failure).toBeInstanceOf(ApiError);
    expect((failure as ApiError).status).toBe(500);
  });

  it.each([
    ["a negative count", { ...reportFixture.files[0], read: -1 }],
    [
      "an unknown action",
      {
        ...reportFixture.files[0],
        problems: [{ action: "loaded", reason: "accepted", count: 1 }],
      },
    ],
    ["a fractional count", { ...reportFixture.files[0], pending: 1.5 }],
  ])("rejects a file with %s", async (_name, file) => {
    server.use(
      http.get(reportUrl, () =>
        HttpResponse.json({ ...reportFixture, files: [file] }),
      ),
    );

    await expect(getHistoryLoadReport(client())).rejects.toBeInstanceOf(
      ApiContractError,
    );
  });

  it("keeps run times with more than three fractional digits, to the millisecond", async () => {
    server.use(
      http.get(reportUrl, () =>
        HttpResponse.json({
          ...reportFixture,
          run: {
            ...reportFixture.run,
            startedAt: "2026-12-03T13:00:00.123456Z",
            endedAt: "2026-12-03T10:02:30.654321-03:00",
          },
        }),
      ),
    );

    const report = await getHistoryLoadReport(client());

    expect(report.run).toMatchObject({
      startedAt: "2026-12-03T13:00:00.123Z",
      endedAt: "2026-12-03T10:02:30.654-03:00",
    });
  });

  it("rejects a run time that is not an absolute instant", async () => {
    server.use(
      http.get(reportUrl, () =>
        HttpResponse.json({
          ...reportFixture,
          run: { ...reportFixture.run, startedAt: "2026-12-03T10:00:00" },
        }),
      ),
    );

    await expect(getHistoryLoadReport(client())).rejects.toBeInstanceOf(
      ApiContractError,
    );
  });
});

describe("getHistoryLoadIssues", () => {
  function recordIssues(received: Received[]) {
    server.use(
      http.get(issuesUrl, ({ request }) => {
        received.push({
          url: request.url,
          authorization: request.headers.get("Authorization"),
        });
        return HttpResponse.json(issuesFixture([pendingLine]));
      }),
    );
  }

  it("asks for the page without filters when none is chosen", async () => {
    const received: Received[] = [];
    recordIssues(received);

    await expect(getHistoryLoadIssues(client(), { page: 1 })).resolves.toEqual(
      issuesFixture([pendingLine]),
    );
    expect(received).toEqual([
      { url: `${issuesUrl}?page=1`, authorization: "Bearer admin-token" },
    ]);
  });

  it("sends the chosen file, type and page", async () => {
    const received: Received[] = [];
    recordIssues(received);

    await getHistoryLoadIssues(client(), {
      file: ORDERS_FILE,
      type: "customer_unmatched",
      page: 2,
    });

    const url = new URL(received[0]?.url ?? "");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      file: ORDERS_FILE,
      type: "customer_unmatched",
      page: "2",
    });
  });

  it("rejects a line number below 1", async () => {
    server.use(
      http.get(issuesUrl, () =>
        HttpResponse.json(issuesFixture([{ ...pendingLine, sourceLine: 0 }])),
      ),
    );

    await expect(
      getHistoryLoadIssues(client(), { page: 1 }),
    ).rejects.toBeInstanceOf(ApiContractError);
  });
});

describe("history load cancellation", () => {
  it("forwards the caller signal to both reads", async () => {
    server.use(
      http.get(reportUrl, () => HttpResponse.json(reportFixture)),
      http.get(issuesUrl, () => HttpResponse.json(issuesFixture([]))),
    );
    const apiClient = client();
    const request = vi.spyOn(apiClient, "request");
    const signal = new AbortController().signal;
    const source = createApiHistoryLoadSource(apiClient);

    await source.getReport(signal);
    await source.getIssues({ page: 1 }, signal);

    expect(request).toHaveBeenNthCalledWith(
      1,
      "api/v1/history-load/report",
      expect.objectContaining({ signal }),
    );
    expect(request).toHaveBeenNthCalledWith(
      2,
      "api/v1/history-load/issues",
      expect.objectContaining({ signal }),
    );
  });

  it("cancels an API read when its signal is aborted", async () => {
    server.use(http.get(reportUrl, () => HttpResponse.json(reportFixture)));
    const controller = new AbortController();
    controller.abort();

    await expect(
      getHistoryLoadReport(client(), controller.signal),
    ).rejects.toMatchObject({ name: "AbortError" });
  });

  it("stops an example read when its signal is aborted", async () => {
    const source = createExampleHistoryLoadSource();
    const controller = new AbortController();
    controller.abort();

    await expect(source.getReport(controller.signal)).rejects.toMatchObject({
      name: "AbortError",
    });
    await expect(
      source.getIssues({ page: 1 }, controller.signal),
    ).rejects.toMatchObject({ name: "AbortError" });
  });

  it("hands the query signal to the source", async () => {
    const signals: (AbortSignal | undefined)[] = [];
    const example = createExampleHistoryLoadSource();
    const source: HistoryLoadSource = {
      kind: "example",
      getReport: (signal) => {
        signals.push(signal);
        return example.getReport();
      },
      getIssues: (filters, signal) => {
        signals.push(signal);
        return example.getIssues(filters);
      },
    };
    const cache = new QueryClient();

    await cache.fetchQuery(historyLoadReportQueryOptions(source));
    await cache.fetchQuery(
      historyLoadIssuesQueryOptions(source, { page: 1 }, 1),
    );

    expect(signals).toHaveLength(2);
    for (const signal of signals) expect(signal).toBeInstanceOf(AbortSignal);
  });
});
