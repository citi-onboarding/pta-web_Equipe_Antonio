import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import { createApiClient } from "@/shared/lib/api/create-client";
import { ApiContractError } from "@/shared/lib/api/errors";
import { server } from "@/shared/testing/msw/server";

import { getErpSyncStatus } from "../api/get-erp-sync-status";

const apiOrigin = "http://localhost:3001";
const statusUrl = `${apiOrigin}/api/v1/erp-sync/status`;
const status = {
  lastSucceededAt: "2026-11-24T13:40:00.123456Z",
  lastAttemptAt: "2026-11-24T11:00:00-03:00",
  lastOutcome: "failed",
  lastFailureKind: "upstream",
  cooldownUntil: null,
};

function fetchStatus() {
  const client = createApiClient({ baseUrl: apiOrigin });
  return getErpSyncStatus(client, new AbortController().signal);
}

describe("getErpSyncStatus", () => {
  it("reads the status from the API origin and converts instants to epoch milliseconds", async () => {
    const received: { method: string; url: string }[] = [];
    server.use(
      http.get(statusUrl, ({ request }) => {
        received.push({ method: request.method, url: request.url });
        return HttpResponse.json(status);
      }),
    );

    await expect(fetchStatus()).resolves.toEqual({
      lastSucceededAt: Date.parse("2026-11-24T13:40:00.123Z"),
      lastAttemptAt: Date.parse("2026-11-24T14:00:00Z"),
      lastOutcome: "failed",
      lastFailureKind: "upstream",
      cooldownUntil: null,
    });
    expect(received).toEqual([{ method: "GET", url: statusUrl }]);
  });

  it("accepts a status that never synchronized", async () => {
    const never = {
      lastSucceededAt: null,
      lastAttemptAt: null,
      lastOutcome: null,
      lastFailureKind: null,
      cooldownUntil: null,
    };
    server.use(http.get(statusUrl, () => HttpResponse.json(never)));

    await expect(fetchStatus()).resolves.toEqual(never);
  });

  it.each([
    ["an unknown outcome", { lastOutcome: "unknown" }],
    [
      "a timestamp without a timezone",
      { lastSucceededAt: "2026-11-24T10:40:00" },
    ],
    [
      "an impossible calendar date",
      { lastSucceededAt: "2026-02-30T10:40:00Z" },
    ],
    ["a missing field", { cooldownUntil: undefined }],
  ])("rejects %s at the feature boundary", async (_reason, change) => {
    server.use(
      http.get(statusUrl, () => HttpResponse.json({ ...status, ...change })),
    );

    await expect(fetchStatus()).rejects.toBeInstanceOf(ApiContractError);
  });
});
