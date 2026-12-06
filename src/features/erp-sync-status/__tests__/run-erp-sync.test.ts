import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import { createApiClient } from "@/shared/lib/api/create-client";
import { ApiContractError, ApiError } from "@/shared/lib/api/errors";
import { server } from "@/shared/testing/msw/server";

import { listErpSyncRuns } from "../api/list-erp-sync-runs";
import { runErpSync } from "../api/run-erp-sync";

const apiOrigin = "http://localhost:3001";
const runUrl = `${apiOrigin}/api/v1/erp-sync/run`;
const runsUrl = `${apiOrigin}/api/v1/erp-sync/runs`;
// Created per call: a client built at import time would keep the fetch that
// MSW has not patched yet and reach the network.
function client() {
  return createApiClient({
    baseUrl: apiOrigin,
    getAuthHeaders: () => ({ Authorization: "Bearer admin-token" }),
  });
}

function answer(body: unknown, status = 200) {
  const requests: { method: string; authorization: string | null }[] = [];
  server.use(
    http.post(runUrl, ({ request }) => {
      requests.push({
        method: request.method,
        authorization: request.headers.get("Authorization"),
      });
      return HttpResponse.json(body as object, { status });
    }),
  );
  return requests;
}

describe("runErpSync", () => {
  it("posts one round with the session token and reads a completed round", async () => {
    const requests = answer({ status: "completed" });
    await expect(runErpSync(client())).resolves.toEqual({ kind: "completed" });
    expect(requests).toEqual([
      { method: "POST", authorization: "Bearer admin-token" },
    ]);
  });

  it("reads an interrupted round", async () => {
    answer({ status: "interrupted" });
    await expect(runErpSync(client())).resolves.toEqual({
      kind: "interrupted",
    });
  });

  it("reads the pause the ERP asked for as an instant", async () => {
    answer({ status: "cooling_down", until: "2026-12-05T18:40:00.000Z" });
    await expect(runErpSync(client())).resolves.toEqual({
      kind: "cooling_down",
      until: Date.parse("2026-12-05T18:40:00.000Z"),
    });
  });

  it("reads the round result carried by 409 and 502", async () => {
    answer({ status: "already_running" }, 409);
    await expect(runErpSync(client())).resolves.toEqual({
      kind: "already_running",
    });
    answer({ status: "failed", kind: "unavailable" }, 502);
    await expect(runErpSync(client())).resolves.toEqual({
      kind: "failed",
      failureKind: "unavailable",
    });
  });

  it("tells a forbidden user apart", async () => {
    answer({ title: "Forbidden" }, 403);
    await expect(runErpSync(client())).resolves.toEqual({ kind: "forbidden" });
  });

  it.each([
    [500, { title: "Internal" }],
    [502, { detail: "not a round result" }],
  ])("throws other failures (%i)", async (status, body) => {
    answer(body, status);
    await expect(runErpSync(client())).rejects.toBeInstanceOf(ApiError);
  });

  it("rejects a 200 outside the contract", async () => {
    answer({ status: "done" });
    await expect(runErpSync(client())).rejects.toBeInstanceOf(ApiContractError);
  });
});

describe("listErpSyncRuns", () => {
  it("reads the ten latest runs and converts their instants", async () => {
    const urls: string[] = [];
    server.use(
      http.get(runsUrl, ({ request }) => {
        urls.push(request.url);
        return HttpResponse.json({
          items: [
            {
              id: 7,
              kind: "erp_sync",
              startedAt: "2026-12-05T13:00:00.000Z",
              endedAt: null,
              result: "running",
              failureKind: null,
              failureHttpStatus: null,
              recordsSaved: {
                customers: 1,
                products: 2,
                receivables: 3,
                total: 6,
              },
              rateLimitWaits: 0,
              outageRetries: 0,
            },
          ],
          page: 1,
          pageSize: 10,
          total: 1,
        });
      }),
    );

    const list = await listErpSyncRuns(client());
    expect(urls).toEqual([`${runsUrl}?page=1&pageSize=10`]);
    expect(list.items[0]).toMatchObject({
      startedAt: Date.parse("2026-12-05T13:00:00.000Z"),
      endedAt: null,
      result: "running",
    });
  });

  it("rejects a run outside the contract", async () => {
    server.use(
      http.get(runsUrl, () =>
        HttpResponse.json({
          items: [{ id: "x" }],
          page: 1,
          pageSize: 10,
          total: 1,
        }),
      ),
    );
    await expect(listErpSyncRuns(client())).rejects.toBeInstanceOf(
      ApiContractError,
    );
  });
});
