import {
  onlineManager,
  QueryClientProvider,
  useQuery,
} from "@tanstack/react-query";
import type { QueryClient } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { delay, http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createApiClient } from "@/shared/lib/api/create-client";
import { createQueryClient } from "@/shared/lib/query/create-query-client";
import { server } from "@/shared/testing/msw/server";

import { createApiDocumentTriageSource } from "../api/document-triage-source";
import type { DocumentTriageSource } from "../api/document-triage-source";
import { UploadForm } from "../components/upload-form";
import { documentTriageListQueryOptions } from "../queries/document-triage-queries";
import {
  apiOrigin,
  orderResult,
  triageList,
  triageUrl,
} from "./triage-fixtures";
import { fileOf, orderPdf } from "./upload-files";

// The minimum scan time is covered in upload-form-hold.test.tsx.
vi.mock("../lib/scan-duration", () => ({ SCAN_DURATION_MS: 0 }));

const unconfirmed =
  "Não foi possível confirmar o envio. Confira a lista antes de enviar de novo.";
const waiting = "Analisando o documento…";

let posts: string[];
let lists: number;

beforeEach(() => {
  posts = [];
  lists = 0;
  server.use(
    http.get(triageUrl, () => {
      lists += 1;
      return HttpResponse.json(triageList);
    }),
  );
});

afterEach(() => {
  onlineManager.setOnline(true);
});

function answerUpload(answer: () => Response | Promise<Response>) {
  server.use(
    http.post(triageUrl, ({ request }) => {
      posts.push(request.url);
      return answer();
    }),
  );
}

function holdUpload() {
  answerUpload(async () => {
    await delay("infinite");
    return HttpResponse.json(orderResult, { status: 201 });
  });
}

// Stands for the list on the same page, so a new request for it is visible.
function ListProbe({ source }: { source: DocumentTriageSource }) {
  useQuery(documentTriageListQueryOptions(source, 1));
  return null;
}

function renderForm(queryClient: QueryClient = createQueryClient()) {
  const source = createApiDocumentTriageSource(
    createApiClient({ baseUrl: apiOrigin }),
  );
  const onUploaded = vi.fn((id: string) =>
    queryClient.getQueryData(["document-triage", "api", "detail", id]),
  );
  const view = render(
    <QueryClientProvider client={queryClient}>
      <ListProbe source={source} />
      <UploadForm source={source} onUploaded={onUploaded} />
    </QueryClientProvider>,
  );
  const user = userEvent.setup({ applyAccept: false });

  return {
    ...view,
    user,
    queryClient,
    onUploaded,
    input: () => screen.getByLabelText("Documento em PDF"),
    button: () => screen.getByRole("button", { name: "Enviar" }),
    async send(file = orderPdf()) {
      await user.upload(screen.getByLabelText("Documento em PDF"), file);
      await user.click(screen.getByRole("button", { name: "Enviar" }));
    },
  };
}

describe("document upload form", () => {
  it("offers a labelled PDF field with its limit", () => {
    const form = renderForm();

    expect(form.input()).toHaveAttribute("type", "file");
    expect(form.input()).toHaveAttribute("accept", ".pdf,application/pdf");
    expect(screen.getByText("PDF de até 10 MB")).toBeInTheDocument();
  });

  it.each([
    [fileOf("foto.jpg", "image/jpeg", 1_000), "Escolha um arquivo PDF."],
    [
      fileOf("grande.pdf", "application/pdf", 14 * 1024 * 1024),
      "O arquivo passa de 10 MB.",
    ],
    [fileOf("vazio.pdf", "application/pdf", 0), "O arquivo está vazio."],
  ])("refuses $name on selection without a request", async (file, message) => {
    answerUpload(() => HttpResponse.json(orderResult, { status: 201 }));
    const form = renderForm();

    await form.user.upload(form.input(), file);

    expect(screen.getByRole("alert")).toHaveTextContent(message);
    expect(form.input()).toHaveAccessibleDescription(
      expect.stringContaining(message) as unknown as string,
    );
    await form.user.click(form.button());
    expect(posts).toHaveLength(0);
  });

  it("names the chosen file where it asked for one", async () => {
    const form = renderForm();
    const prompt = "Clique para escolher o arquivo";
    expect(screen.getByText(prompt)).toBeVisible();

    expect(screen.getByText("Documento em PDF")).toBeVisible();

    await form.user.upload(form.input(), orderPdf());
    expect(screen.getByText(orderPdf().name)).toBeVisible();
    expect(screen.queryByText(prompt)).not.toBeInTheDocument();
    // The title confirms the file instead of asking for one again.
    expect(screen.getByText("Documento adicionado")).toBeVisible();
    expect(screen.queryByText("Documento em PDF")).not.toBeInTheDocument();
    expect(form.input()).toHaveAccessibleName("Documento em PDF");
  });

  it("keeps Enviar disabled until an accepted file is chosen", async () => {
    answerUpload(() => HttpResponse.json(orderResult, { status: 201 }));
    const form = renderForm();

    expect(form.button()).toHaveAttribute("aria-disabled", "true");
    await form.user.click(form.button());
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(posts).toHaveLength(0);

    await form.user.upload(form.input(), fileOf("nota.txt", "text/plain", 10));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Escolha um arquivo PDF.",
    );
    expect(form.button()).toHaveAttribute("aria-disabled", "true");

    await form.user.upload(form.input(), orderPdf());
    expect(form.button()).not.toHaveAttribute("aria-disabled");
  });

  it("sends an accepted file, keeps the result and reports its id", async () => {
    answerUpload(() => HttpResponse.json(orderResult, { status: 201 }));
    const form = renderForm();
    await waitFor(() => expect(lists).toBe(1));

    await form.send();

    await waitFor(() =>
      expect(form.onUploaded).toHaveBeenCalledWith(orderResult.id),
    );
    expect(form.onUploaded.mock.results[0].value).toMatchObject({
      id: orderResult.id,
    });
    expect(posts).toEqual([triageUrl]);
    await waitFor(() => expect(lists).toBe(2));
  });

  it.each([
    [
      "a PDF of exactly 10,000,000 bytes",
      fileOf("limite.pdf", "application/pdf", 10_000_000),
    ],
    ["an untyped file named .PDF", fileOf("PEDIDO.PDF", "", 1_000)],
  ])("sends %s in one request", async (_label, file) => {
    answerUpload(() => HttpResponse.json(orderResult, { status: 201 }));
    const form = renderForm();

    await form.send(file);

    await waitFor(() =>
      expect(form.onUploaded).toHaveBeenCalledWith(orderResult.id),
    );
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(posts).toEqual([triageUrl]);
  });

  it("announces the analysis and blocks a second send", async () => {
    holdUpload();
    const form = renderForm();

    await form.send();

    expect(await screen.findByRole("status")).toHaveTextContent(waiting);
    // The animation takes the place of the file field while it runs.
    expect(
      screen.getByRole("progressbar", { name: "Analisando o documento" }),
    ).toBeVisible();
    expect(screen.queryByLabelText("Documento em PDF")).not.toBeInTheDocument();
    expect(form.button()).toHaveAttribute("aria-disabled", "true");
    await form.user.click(form.button());
    form.button().focus();
    await form.user.keyboard("{Enter}");
    fireEvent.submit(form.button().closest("form") as HTMLFormElement);
    await waitFor(() => expect(posts).toHaveLength(1));
  });

  it("stays busy when the form comes back before the answer", async () => {
    holdUpload();
    const first = renderForm();
    await first.send();
    await waitFor(() => expect(posts).toHaveLength(1));
    first.unmount();

    const second = renderForm(first.queryClient);

    expect(screen.getByRole("status")).toHaveTextContent(waiting);
    expect(screen.queryByLabelText("Documento em PDF")).not.toBeInTheDocument();
    fireEvent.submit(second.button().closest("form") as HTMLFormElement);
    expect(posts).toHaveLength(1);
  });

  it.each([
    [
      "the AI spend limit",
      "Limite de uso da IA atingido",
      "Limite de uso da IA atingido. Avise o administrador.",
    ],
    [
      "triage being unavailable",
      "Document triage is not available.",
      "A triagem está indisponível agora. Tente mais tarde.",
    ],
    [
      "a 503 from elsewhere",
      undefined,
      "A triagem está indisponível agora. Tente mais tarde.",
    ],
  ])("explains a 503 for %s", async (_label, detail, message) => {
    answerUpload(() =>
      HttpResponse.json(
        { title: "Service Unavailable", status: 503, detail },
        { status: 503 },
      ),
    );
    const form = renderForm();

    await form.send();

    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(form.input()).toBeEnabled();
    expect(form.onUploaded).not.toHaveBeenCalled();
    expect(posts).toHaveLength(1);
  });

  it.each([
    [
      429,
      "Você atingiu o limite de envios por hora. Tente novamente mais tarde.",
    ],
    [413, "O arquivo passa do limite de tamanho ou de páginas."],
    [415, "O arquivo não é um PDF válido."],
    [400, "O envio não foi aceito. Escolha o arquivo novamente."],
    [403, "Você não tem acesso à triagem de documentos."],
  ])("explains a %i refusal and stays usable", async (status, message) => {
    answerUpload(() => HttpResponse.json({ title: "Refused" }, { status }));
    const form = renderForm();

    await form.send();

    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(form.input()).toBeEnabled();
    expect(form.button()).not.toHaveAttribute("aria-disabled");
    expect(form.onUploaded).not.toHaveBeenCalled();
    expect(posts).toHaveLength(1);
  });

  it.each([
    ["a network error", () => HttpResponse.error()],
    ["a 500", () => HttpResponse.json({ title: "Broken" }, { status: 500 })],
    [
      "an answer outside the contract",
      () => HttpResponse.json({ id: "1" }, { status: 201 }),
    ],
  ])("does not guess after %s", async (_label, answer) => {
    answerUpload(answer);
    const form = renderForm();
    await waitFor(() => expect(lists).toBe(1));

    await form.send();

    expect(await screen.findByRole("alert")).toHaveTextContent(unconfirmed);
    await waitFor(() => expect(lists).toBe(2));
    expect(form.onUploaded).not.toHaveBeenCalled();
    expect(posts).toHaveLength(1);
  });

  it("tries at once while offline instead of sending later", async () => {
    answerUpload(() => HttpResponse.error());
    const form = renderForm();
    onlineManager.setOnline(false);

    await form.send();

    expect(await screen.findByRole("alert")).toHaveTextContent(unconfirmed);
    expect(posts).toHaveLength(1);
  });
});
