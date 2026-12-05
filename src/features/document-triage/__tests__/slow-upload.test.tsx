import { QueryClientProvider, useQuery } from "@tanstack/react-query";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createApiClient } from "@/shared/lib/api/create-client";
import { createQueryClient } from "@/shared/lib/query/create-query-client";

import { createApiDocumentTriageSource } from "../api/document-triage-source";
import type { DocumentTriageSource } from "../api/document-triage-source";
import { uploadDocument } from "../api/upload-document";
import { UploadForm } from "../components/upload-form";
import { documentTriageListQueryOptions } from "../queries/document-triage-queries";
import { apiOrigin, orderResult, triageList } from "./triage-fixtures";
import { orderPdf } from "./upload-files";

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

// A server that lists at once and answers an upload after `ms`, or never;
// aborts behave as in real fetch.
function slowFetch(ms: number | null) {
  return vi.fn<typeof fetch>().mockImplementation((_input, init) => {
    if (init?.method !== "POST")
      return Promise.resolve(Response.json(triageList));
    return new Promise((resolve, reject) => {
      if (ms !== null) {
        setTimeout(
          () => resolve(Response.json(orderResult, { status: 201 })),
          ms,
        );
      }
      init.signal?.addEventListener(
        "abort",
        () => reject(init.signal?.reason),
        { once: true },
      );
    });
  });
}

// The client keeps its 10 s default: only the upload may wait longer.
function slowClient(fetch: typeof globalThis.fetch) {
  return createApiClient({ baseUrl: apiOrigin, fetch });
}

// Stands for the list on the same page, so a new request for it is visible.
function ListProbe({ source }: { source: DocumentTriageSource }) {
  useQuery(documentTriageListQueryOptions(source, 1));
  return null;
}

function sendThroughForm(ms: number | null) {
  const onUploaded = vi.fn();
  const fetch = slowFetch(ms);
  const source = createApiDocumentTriageSource(slowClient(fetch));
  render(
    <QueryClientProvider client={createQueryClient()}>
      <ListProbe source={source} />
      <UploadForm source={source} onUploaded={onUploaded} />
    </QueryClientProvider>,
  );
  const input = screen.getByLabelText("Documento em PDF");
  fireEvent.change(input, { target: { files: [orderPdf()] } });
  fireEvent.submit(input.closest("form") as HTMLFormElement);
  const calls = (method: "GET" | "POST") =>
    fetch.mock.calls.filter(([, init]) => (init?.method ?? "GET") === method)
      .length;
  return { onUploaded, calls };
}

function advance(ms: number) {
  return act(() => vi.advanceTimersByTimeAsync(ms));
}

describe("a slow analysis", () => {
  it("accepts an answer after 60 seconds", async () => {
    const { onUploaded } = sendThroughForm(60_000);

    await advance(60_000);
    await advance(0);

    expect(onUploaded).toHaveBeenCalledWith(orderResult.id);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("gives up after 90 seconds without guessing", async () => {
    const { onUploaded, calls } = sendThroughForm(null);
    await advance(0);
    expect(calls("GET")).toBe(1);

    await advance(89_999);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    await advance(1);
    // The query cache notifies React on a timer that a fake clock runs 1 ms on.
    await advance(1);

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Não foi possível confirmar o envio. Confira a lista antes de enviar de novo.",
    );
    expect(onUploaded).not.toHaveBeenCalled();
    // The server may have stored it: the list is asked again, the upload not.
    await advance(1);
    expect(calls("GET")).toBe(2);
    expect(calls("POST")).toBe(1);
  });

  it("times out the request itself at 90 seconds", async () => {
    const rejected = expect(
      uploadDocument(slowClient(slowFetch(null)), orderPdf()),
    ).rejects.toHaveProperty("name", "TimeoutError");

    await vi.advanceTimersByTimeAsync(90_000);

    await rejected;
  });
});
