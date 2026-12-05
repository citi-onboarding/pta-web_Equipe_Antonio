import { inspect } from "node:util";

import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createApiClient } from "@/shared/lib/api/create-client";
import { createQueryClient } from "@/shared/lib/query/create-query-client";
import { setErrorReporter } from "@/shared/lib/report-error";
import type { ErrorReporter } from "@/shared/lib/report-error";
import {
  sessionAuthHeaders,
  writeSessionToken,
} from "@/shared/lib/session-token";
import { server } from "@/shared/testing/msw/server";

import { createApiDocumentTriageSource } from "../api/document-triage-source";
import type { DocumentTriageSource } from "../api/document-triage-source";
import { DownloadPdfButton } from "../components/download-pdf-button";
import { UploadForm } from "../components/upload-form";
import { useTriage } from "../queries/use-triage";
import { useTriageList } from "../queries/use-triage-list";
import { apiOrigin, orderResult, triageId, triageUrl } from "./triage-fixtures";
import { fileOf } from "./upload-files";

const marker = "MARKER-joana-81999990000";
// The detail the API sends when the AI spend limit is reached.
const spendLimit = "Limite de uso da IA atingido";
const markedName = `${marker}.pdf`;

const reporter = vi.fn<ErrorReporter>();
let restoreReporter: () => void;
let consoleCalls: unknown[][];

beforeEach(() => {
  reporter.mockReset();
  restoreReporter = setErrorReporter(reporter);
  consoleCalls = [];
  for (const method of ["log", "info", "warn", "error", "debug"] as const) {
    vi.spyOn(console, method).mockImplementation((...args: unknown[]) => {
      consoleCalls.push(args);
    });
  }
  writeSessionToken("token");
});

afterEach(() => {
  restoreReporter();
  vi.restoreAllMocks();
  sessionStorage.clear();
  localStorage.clear();
});

function ReadProbe({ read }: { read: () => { isError: boolean } }) {
  return read().isError ? <p role="alert">failed</p> : null;
}

const operations = {
  upload: {
    url: triageUrl,
    method: http.post,
    element: (source: DocumentTriageSource) => (
      <UploadForm source={source} onUploaded={() => undefined} />
    ),
    async act() {
      const user = userEvent.setup();
      await user.upload(
        screen.getByLabelText("Documento em PDF"),
        fileOf(markedName, "application/pdf", 1_000),
      );
      await user.click(screen.getByRole("button", { name: "Enviar" }));
    },
  },
  list: {
    url: triageUrl,
    method: http.get,
    element: (source: DocumentTriageSource) => (
      <ReadProbe read={() => useTriageList(source, 1)} />
    ),
    act: async () => undefined,
  },
  detail: {
    url: `${triageUrl}/${triageId}`,
    method: http.get,
    element: (source: DocumentTriageSource) => (
      <ReadProbe read={() => useTriage(source, triageId)} />
    ),
    act: async () => undefined,
  },
  download: {
    url: `${triageUrl}/${triageId}/file`,
    method: http.get,
    element: (source: DocumentTriageSource) => (
      <DownloadPdfButton source={source} id={triageId} fileName={markedName} />
    ),
    async act() {
      await userEvent.setup().click(screen.getByRole("button"));
    },
  },
};

type Operation = keyof typeof operations;
const names = Object.keys(operations) as Operation[];

const failures = [
  {
    label: "a 500",
    kind: "ApiError",
    status: 500,
    answer: () =>
      HttpResponse.json({ message: marker, detail: marker }, { status: 500 }),
  },
  {
    label: "a 503 other than the AI spend limit",
    kind: "ApiError",
    status: 503,
    answer: () => HttpResponse.json({ detail: marker }, { status: 503 }),
  },
  {
    label: "a network error",
    kind: "TypeError",
    status: undefined,
    answer: () => HttpResponse.error(),
  },
  {
    label: "an answer outside the contract",
    kind: "ApiContractError",
    status: 200,
    answer: () => HttpResponse.json({ ...orderResult, id: marker }),
  },
];

async function run(name: Operation, answer: () => Response) {
  const operation = operations[name];
  server.use(operation.method(operation.url, answer));
  const queryClient = createQueryClient();
  queryClient.setDefaultOptions({
    queries: { ...queryClient.getDefaultOptions().queries, retryDelay: 0 },
  });
  const source = createApiDocumentTriageSource(
    createApiClient({
      baseUrl: apiOrigin,
      getAuthHeaders: sessionAuthHeaders,
    }),
  );
  const element: ReactNode = operation.element(source);
  render(
    <QueryClientProvider client={queryClient}>{element}</QueryClientProvider>,
  );
  await operation.act();
  await screen.findByRole("alert");
}

function expectNothingLeaked() {
  const written = inspect([consoleCalls, reporter.mock.calls], {
    depth: Infinity,
    showHidden: true,
  });
  expect(written).not.toContain(marker);
  expect(localStorage).toHaveLength(0);
  expect(Object.values({ ...sessionStorage })).toEqual(["token"]);
}

describe("document triage failure reporting", () => {
  describe.each(names)("%s", (name) => {
    it.each(failures)(
      "reports $label without anything from the document",
      async ({ answer, kind, status }) => {
        await run(name, answer);

        await waitFor(() => expect(reporter).toHaveBeenCalledOnce());
        const [error, context] = reporter.mock.calls[0];
        expect(error).toBeInstanceOf(Error);
        expect((error as Error).message).toBe(`Document triage ${name} failed`);
        expect((error as Error).cause).toBeUndefined();
        expect(Object.keys(error as Error)).toEqual([]);
        expect(context).toEqual({ operation: name, kind, status });
        expectNothingLeaked();
      },
    );

    it.each([400, 401, 403, 404, 413, 415, 429])(
      "does not report an expected %i",
      async (status) => {
        await run(name, () =>
          HttpResponse.json({ detail: marker }, { status }),
        );

        expect(reporter).not.toHaveBeenCalled();
        expectNothingLeaked();
      },
    );

    it("does not report the AI spend limit", async () => {
      await run(name, () =>
        HttpResponse.json(
          { title: "Service Unavailable", detail: spendLimit },
          { status: 503 },
        ),
      );

      expect(reporter).not.toHaveBeenCalled();
      expectNothingLeaked();
    });
  });
});
