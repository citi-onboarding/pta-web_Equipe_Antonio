import { QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { delay, http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createApiClient } from "@/shared/lib/api/create-client";
import { createQueryClient } from "@/shared/lib/query/create-query-client";
import {
  sessionAuthHeaders,
  writeSessionToken,
} from "@/shared/lib/session-token";
import { server } from "@/shared/testing/msw/server";

import { createApiDocumentTriageSource } from "../api/document-triage-source";
import { DownloadPdfButton } from "../components/download-pdf-button";
import { saveFile } from "../lib/save-file";
import { stubFileSaving } from "./object-url";
import { apiOrigin, orderResult, triageId, triageUrl } from "./triage-fixtures";

const fileUrl = `${triageUrl}/${triageId}/file`;
const failure = "Não foi possível baixar o PDF.";

let saving: ReturnType<typeof stubFileSaving>;
let requests: (string | null)[];

// The link is released seconds after the click. The fake clock moves with real
// time, so requests and waiting work, and runs what is left before the stub of
// object URLs goes away.
beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  saving = stubFileSaving();
  requests = [];
  writeSessionToken("token");
});

afterEach(() => {
  vi.runOnlyPendingTimers();
  vi.useRealTimers();
  saving.restore();
  sessionStorage.clear();
});

// Firefox and Safari may still be reading the file a moment after the click.
const releaseDelay = 10_000;

function answerFile(answer: () => Response | Promise<Response>) {
  server.use(
    http.get(fileUrl, ({ request }) => {
      requests.push(request.headers.get("Authorization"));
      return answer();
    }),
  );
}

function pdf() {
  return new HttpResponse("%PDF-1.4", {
    headers: { "Content-Type": "application/pdf" },
  });
}

function renderButton() {
  const queryClient = createQueryClient();
  const source = createApiDocumentTriageSource(
    createApiClient({
      baseUrl: apiOrigin,
      getAuthHeaders: sessionAuthHeaders,
    }),
  );
  render(
    <QueryClientProvider client={queryClient}>
      <DownloadPdfButton
        source={source}
        id={triageId}
        fileName={orderResult.fileName}
      />
    </QueryClientProvider>,
  );
  return {
    queryClient,
    user: userEvent.setup(),
    button: () =>
      screen.getByRole("button", {
        name: `Baixar PDF: ${orderResult.fileName}`,
      }),
  };
}

describe("saveFile", () => {
  it("saves through a temporary link and releases it seconds later", () => {
    saveFile(new Blob(["x"]), "pedido.pdf");

    expect(saving.clicks).toHaveLength(1);
    expect(saving.clicks[0]).toMatchObject({
      download: "pedido.pdf",
      href: "blob:triage-file",
      target: "",
    });
    expect(saving.clicks[0].anchor.isConnected).toBe(false);
    vi.advanceTimersByTime(releaseDelay - 1);
    expect(saving.revokeObjectURL).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(saving.revokeObjectURL).toHaveBeenCalledExactlyOnceWith(
      "blob:triage-file",
    );
  });

  it("releases the link even when the click throws", () => {
    saving.click.mockImplementation(() => {
      throw new Error("blocked");
    });

    expect(() => saveFile(new Blob(["x"]), "pedido.pdf")).toThrow("blocked");
    const anchor = saving.click.mock.contexts[0] as HTMLAnchorElement;
    expect(anchor.isConnected).toBe(false);
    expect(saving.revokeObjectURL).not.toHaveBeenCalled();
    vi.advanceTimersByTime(releaseDelay);
    expect(saving.revokeObjectURL).toHaveBeenCalledExactlyOnceWith(
      "blob:triage-file",
    );
  });
});

describe("PDF download", () => {
  it("fetches with the session token and saves under the file name", async () => {
    answerFile(pdf);
    const opened = vi.spyOn(window, "open");
    const view = renderButton();

    await view.user.click(view.button());

    await waitFor(() => expect(saving.clicks).toHaveLength(1));
    expect(requests).toEqual(["Bearer token"]);
    expect(saving.clicks[0]).toMatchObject({
      download: orderResult.fileName,
      target: "",
    });
    expect(opened).not.toHaveBeenCalled();
    expect(saving.revokeObjectURL).not.toHaveBeenCalled();
    vi.advanceTimersByTime(releaseDelay);
    expect(saving.revokeObjectURL).toHaveBeenCalledExactlyOnceWith(
      "blob:triage-file",
    );
    const mutations = view.queryClient.getMutationCache().getAll();
    expect(mutations.map((mutation) => mutation.state.data)).toEqual([
      undefined,
    ]);
    expect(view.queryClient.getQueryCache().getAll()).toEqual([]);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("sends one request while the file is on its way", async () => {
    answerFile(async () => {
      await delay("infinite");
      return pdf();
    });
    const view = renderButton();

    await view.user.click(view.button());
    expect(view.button()).toHaveAttribute("aria-disabled", "true");
    await view.user.click(view.button());
    fireEvent.click(view.button());

    await waitFor(() => expect(requests).toHaveLength(1));
  });

  it.each([
    [
      "a 404",
      () => HttpResponse.json({ title: "Gone" }, { status: 404 }),
      "Triagem não encontrada.",
    ],
    [
      "a page instead of a PDF",
      () => HttpResponse.html("<p>sign in</p>"),
      failure,
    ],
    ["a network error", () => HttpResponse.error(), failure],
  ])("saves nothing after %s", async (_label, answer, message) => {
    answerFile(answer);
    const view = renderButton();

    await view.user.click(view.button());

    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(saving.createObjectURL).not.toHaveBeenCalled();
    expect(saving.clicks).toEqual([]);
    expect(view.button()).not.toHaveAttribute("aria-disabled");
  });
});
