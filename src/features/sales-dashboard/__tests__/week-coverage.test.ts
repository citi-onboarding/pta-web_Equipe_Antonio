import { http, HttpResponse } from "msw";
import type { JsonBodyType } from "msw";
import { describe, expect, it } from "vitest";

import { createApiClient } from "@/shared/lib/api/create-client";
import { server } from "@/shared/testing/msw/server";

import { getWeeklyRevenue } from "../api/get-weekly-revenue";
import { isWeekNotCovered, WeekNotCoveredError } from "../lib/week-coverage";

const apiOrigin = "http://localhost:3001";
const weeklyUrl = `${apiOrigin}/api/v1/sales-dashboard/weekly-revenue`;

const client = () =>
  createApiClient({
    baseUrl: apiOrigin,
    getAuthHeaders: () => ({ Authorization: "Bearer session-token-1" }),
  });

function problem(status: number, body: JsonBodyType) {
  return HttpResponse.json(body, {
    status,
    headers: { "Content-Type": "application/problem+json" },
  });
}

/** The error the real feature call rejects with for one API answer. */
async function failureFor(answer: () => Response) {
  server.use(http.get(weeklyUrl, answer));
  return getWeeklyRevenue(client(), "2026-09-21").then(
    () => {
      throw new Error("The request was expected to fail.");
    },
    (error: unknown) => error as Error,
  );
}

describe("isWeekNotCovered", () => {
  it("recognizes a 400 whose Problem Details reason is not_covered", async () => {
    const failure = await failureFor(() =>
      problem(400, {
        type: "about:blank",
        title: "Bad Request",
        status: 400,
        detail:
          "Revenue is available only for weeks that end on or after 2025-01-06.",
        reason: "not_covered",
      }),
    );

    expect(isWeekNotCovered(failure)).toBe(true);
  });

  it("recognizes the sample source's refusal", () => {
    expect(isWeekNotCovered(new WeekNotCoveredError("2026-10-26"))).toBe(true);
  });

  it.each([
    [
      "a 400 whose reason is open",
      () => problem(400, { status: 400, reason: "open" }),
    ],
    [
      "a 400 without reason whose detail says the week is not covered",
      () =>
        problem(400, {
          status: 400,
          detail: "not_covered: the ERP does not cover this week.",
        }),
    ],
    [
      "a 400 with an unknown reason spelling",
      () => problem(400, { status: 400, reason: "not-covered" }),
    ],
    [
      "a 500 that carries reason not_covered",
      () => problem(500, { status: 500, reason: "not_covered" }),
    ],
    ["a network failure", () => HttpResponse.error()],
  ])("does not recognize %s", async (_label, answer) => {
    const failure = await failureFor(answer);

    expect(isWeekNotCovered(failure)).toBe(false);
  });

  it("does not recognize an unrelated error", () => {
    expect(isWeekNotCovered(new Error("not_covered"))).toBe(false);
  });
});
