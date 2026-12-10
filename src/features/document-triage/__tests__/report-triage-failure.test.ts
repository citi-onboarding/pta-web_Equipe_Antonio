import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/shared/lib/api/errors";
import { setErrorReporter } from "@/shared/lib/report-error";
import type { ErrorReporter } from "@/shared/lib/report-error";

import { reportTriageFailure } from "../lib/report-triage-failure";

const reporter = vi.fn<ErrorReporter>();
let restoreReporter: () => void;

beforeEach(() => {
  reporter.mockReset();
  restoreReporter = setErrorReporter(reporter);
});

afterEach(() => restoreReporter());

function apiError(status: number) {
  return new ApiError(`Request failed with ${status}`, {
    status,
    url: "https://api.example.test/api/v1/document-triage/forwards",
    body: { type: "about:blank" },
  });
}

describe("reportTriageFailure", () => {
  it("does not report a 409 from forwarding: the screen explains it", async () => {
    reportTriageFailure("forward", apiError(409));

    await Promise.resolve();
    expect(reporter).not.toHaveBeenCalled();
  });

  it("still reports a 500 from forwarding", async () => {
    reportTriageFailure("forward", apiError(500));

    await vi.waitFor(() => expect(reporter).toHaveBeenCalledTimes(1));
  });
});
