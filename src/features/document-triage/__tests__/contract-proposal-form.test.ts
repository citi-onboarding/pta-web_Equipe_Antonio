import { describe, expect, it } from "vitest";

import { ApiContractError, ApiError } from "@/shared/lib/api/errors";

import {
  checkProposalForm,
  confirmRefusal,
  discardRefusal,
  initialProposalValues,
  proposalReadRefusal,
  proposalRequestFailure,
} from "../lib/contract-proposal-form";
import type { ProposalFormValues } from "../lib/contract-proposal-form";
import { contractProposalSchema } from "../types/contract-proposal";
import { emptyProposal, proposal } from "./contract-proposal-fixtures";

const parsed = contractProposalSchema.parse(proposal);
const parsedEmpty = contractProposalSchema.parse(emptyProposal);

function valuesWith(change: Partial<ProposalFormValues>): ProposalFormValues {
  return { ...initialProposalValues(parsed), ...change };
}

function errorsOf(values: ProposalFormValues, from = parsed) {
  const result = checkProposalForm(values, from);
  return "errors" in result ? result.errors : {};
}

function apiError(status: number, detail?: string) {
  return new ApiError("Refused", {
    status,
    url: "http://localhost:3001/api/v1/contract-proposals/x/confirm",
    body: detail === undefined ? undefined : { detail },
  });
}

describe("initialProposalValues", () => {
  it("fills each field from the proposal, money in reais", () => {
    expect(initialProposalValues(parsed)).toEqual({
      number: "CF-2026-090",
      customerCode: "C0090",
      startsOn: "2026-03-05",
      endsOn: "2028-03-04",
      noticeDays: "45",
      autoRenewal: "no",
      paymentTermsDays: "28",
      minimumMonthly: "30.000,00",
      hasAmendment: "no",
    });
  });

  it("leaves every missing value empty", () => {
    expect(initialProposalValues(parsedEmpty)).toEqual({
      number: "",
      customerCode: "C0090",
      startsOn: "",
      endsOn: "",
      noticeDays: "",
      autoRenewal: "",
      paymentTermsDays: "",
      minimumMonthly: "",
      hasAmendment: "",
    });
  });
});

describe("checkProposalForm", () => {
  it("builds the confirmation from valid values, trimmed and in cents", () => {
    expect(
      checkProposalForm(
        valuesWith({
          number: "  CF-2026-090 ",
          customerCode: " C0090",
          minimumMonthly: "R$ 35.000,00",
          autoRenewal: "yes",
          hasAmendment: "yes",
        }),
        parsed,
      ),
    ).toEqual({
      body: {
        customerCode: "C0090",
        number: "CF-2026-090",
        startsOn: "2026-03-05",
        endsOn: "2028-03-04",
        noticeDays: 45,
        autoRenewal: true,
        paymentTermsDays: 28,
        minimumMonthlyCents: 3500000,
        hasAmendment: true,
      },
    });
  });

  it("leaves the notice out only when the proposal had none", () => {
    const result = checkProposalForm(
      {
        ...initialProposalValues(parsedEmpty),
        number: "CF-1",
        startsOn: "2026-01-01",
        endsOn: "2026-12-31",
        autoRenewal: "no",
        paymentTermsDays: "30",
        minimumMonthly: "R$ 1.234,5",
        hasAmendment: "no",
      },
      parsedEmpty,
    );

    expect(result).toEqual({
      body: {
        customerCode: "C0090",
        number: "CF-1",
        startsOn: "2026-01-01",
        endsOn: "2026-12-31",
        autoRenewal: false,
        paymentTermsDays: 30,
        minimumMonthlyCents: 123450,
        hasAmendment: false,
      },
    });
    expect("body" in result && result.body).not.toHaveProperty("noticeDays");
  });

  it("refuses an empty notice when the 30-day default is not shorter than the term", () => {
    const values = {
      ...initialProposalValues(parsedEmpty),
      number: "CF-1",
      startsOn: "2026-01-01",
      autoRenewal: "no" as const,
      paymentTermsDays: "30",
      minimumMonthly: "1,00",
      hasAmendment: "no" as const,
    };

    expect(errorsOf({ ...values, endsOn: "2026-01-31" }, parsedEmpty)).toEqual({
      noticeDays:
        "Sem aviso, valem 30 dias, e o aviso precisa ser menor que a vigência.",
    });
    expect(errorsOf({ ...values, endsOn: "2026-02-01" }, parsedEmpty)).toEqual(
      {},
    );
  });

  it("refuses an emptied extracted notice", () => {
    expect(errorsOf(valuesWith({ noticeDays: "" }))).toEqual({
      noticeDays: "Informe o aviso prévio.",
    });
  });

  it.each([
    ["number", "", "Preencha este campo."],
    ["number", "   ", "Preencha este campo."],
    ["number", "N".repeat(65), "Use até 64 caracteres."],
    ["customerCode", "", "Preencha este campo."],
    ["customerCode", "C".repeat(65), "Use até 64 caracteres."],
    ["startsOn", "", "Informe uma data válida."],
    ["startsOn", "2026-02-30", "Informe uma data válida."],
    ["endsOn", "", "Informe uma data válida."],
    ["noticeDays", "2,5", "Use um número inteiro de dias, de 0 a 3650."],
    ["noticeDays", "-1", "Use um número inteiro de dias, de 0 a 3650."],
    ["noticeDays", "3651", "Use um número inteiro de dias, de 0 a 3650."],
    ["autoRenewal", "", "Escolha Sim ou Não."],
    ["hasAmendment", "", "Escolha Sim ou Não."],
    ["paymentTermsDays", "", "Preencha este campo."],
    ["paymentTermsDays", "2,5", "Use um número inteiro de dias, de 0 a 3650."],
    ["paymentTermsDays", "3651", "Use um número inteiro de dias, de 0 a 3650."],
    ["minimumMonthly", "", "Preencha este campo."],
    [
      "minimumMonthly",
      "35.00",
      "Use um valor em reais, como 35.000,00, até 21.474.836,47.",
    ],
    [
      "minimumMonthly",
      "21.474.836,48",
      "Use um valor em reais, como 35.000,00, até 21.474.836,47.",
    ],
  ] as const)("refuses %s %j", (field, value, message) => {
    expect(errorsOf(valuesWith({ [field]: value }))).toEqual({
      [field]: message,
    });
  });

  it("refuses an end that is not after the start", () => {
    expect(errorsOf(valuesWith({ endsOn: "2026-01-01" }))).toEqual({
      endsOn: "O fim precisa ser depois do início",
    });
    expect(errorsOf(valuesWith({ endsOn: "2026-03-05" }))).toEqual({
      endsOn: "O fim precisa ser depois do início",
    });
  });

  it("refuses a notice not shorter than the term and accepts one day less", () => {
    expect(errorsOf(valuesWith({ noticeDays: "730" }))).toEqual({
      noticeDays: "O aviso precisa ser menor que a vigência.",
    });
    expect(
      checkProposalForm(valuesWith({ noticeDays: "729" }), parsed),
    ).toEqual({ body: expect.objectContaining({ noticeDays: 729 }) });
  });

  it("accepts the inclusive limits", () => {
    expect(
      checkProposalForm(
        valuesWith({
          noticeDays: "0",
          paymentTermsDays: "3650",
          minimumMonthly: "21.474.836,47",
          number: "N".repeat(64),
        }),
        parsed,
      ),
    ).toEqual({
      body: expect.objectContaining({
        noticeDays: 0,
        paymentTermsDays: 3650,
        minimumMonthlyCents: 2147483647,
        number: "N".repeat(64),
      }),
    });
  });

  it("reports every refused field at once", () => {
    expect(
      Object.keys(
        errorsOf(
          valuesWith({ number: "", autoRenewal: "", minimumMonthly: "35.00" }),
        ),
      ),
    ).toEqual(["number", "autoRenewal", "minimumMonthly"]);
  });
});

describe("confirmRefusal", () => {
  it.each([
    [
      422,
      "The end must be after the start.",
      "endsOn",
      "O fim precisa ser depois do início",
    ],
    [
      422,
      "Aviso maior que a vigência.",
      "noticeDays",
      "O aviso precisa ser menor que a vigência.",
    ],
    [
      422,
      "The customer does not exist.",
      "customerCode",
      "Cliente não encontrado no cadastro.",
    ],
    [
      409,
      "Contract number already exists.",
      "number",
      "Já existe um contrato com este número.",
    ],
    [
      422,
      "Confirm the notice days read from the PDF.",
      "noticeDays",
      "Informe o aviso prévio.",
    ],
  ])("puts %i %j beside its field", (status, detail, field, message) => {
    expect(confirmRefusal(apiError(status, detail))).toEqual({
      kind: "field",
      field,
      message,
    });
  });

  it("reads a decided proposal again on its 409", () => {
    expect(
      confirmRefusal(apiError(409, "The proposal has already been decided.")),
    ).toEqual({ kind: "decided" });
  });

  it.each([
    [
      apiError(422, "The final contract fields are invalid."),
      "O servidor recusou os dados. Confira os campos.",
    ],
    [apiError(422), "O servidor recusou os dados. Confira os campos."],
    [apiError(403), "Você não tem acesso para confirmar este contrato."],
    [apiError(404), "Proposta não encontrada."],
    [
      apiError(500),
      "Não foi possível confirmar. Confira a lista de contratos antes de tentar de novo.",
    ],
    [
      new ApiContractError("Bad answer", { status: 201, url: "x", issues: [] }),
      "Não foi possível confirmar. Confira a lista de contratos antes de tentar de novo.",
    ],
    [
      new DOMException("timed out", "TimeoutError"),
      "Não foi possível confirmar. Confira a lista de contratos antes de tentar de novo.",
    ],
  ])("gives a general message for %s", (error, message) => {
    expect(confirmRefusal(error)).toEqual({ kind: "general", message });
  });
});

describe("other proposal failures", () => {
  it.each([
    [apiError(503), "A leitura do PDF está indisponível agora"],
    [
      apiError(503, "Limite de uso da IA atingido"),
      "Limite de uso da IA atingido. Avise o administrador.",
    ],
    [apiError(409), "Este PDF já teve uma proposta confirmada ou descartada."],
    [
      new ApiError("Refused", {
        status: 409,
        url: "x",
        body: {
          type: "https://node-boilerplate.dev/problems/contract-proposal-in-progress",
        },
      }),
      "A leitura deste contrato já está em andamento. Espere um pouco e clique de novo.",
    ],
    [
      apiError(429),
      "Você atingiu o limite de leituras de PDF por hora. Tente novamente mais tarde.",
    ],
    [apiError(403), "Você não tem acesso para propor este cadastro."],
    [apiError(500), "Não foi possível criar a proposta. Tente de novo."],
    [
      new ApiContractError("Bad answer", { status: 201, url: "x", issues: [] }),
      "Não foi possível criar a proposta. Tente de novo.",
    ],
    [
      new DOMException("API request timed out.", "TimeoutError"),
      "A leitura pode ainda estar em andamento. Espere um pouco e clique de novo: a proposta pronta abre sem nova leitura.",
    ],
  ])("explains a failed request (%s)", (error, message) => {
    expect(proposalRequestFailure(error)).toBe(message);
  });

  it.each([
    [apiError(404), "Proposta não encontrada."],
    [apiError(400), "Proposta não encontrada."],
    [apiError(403), "Você não tem acesso a esta proposta."],
    [apiError(500), undefined],
  ])("explains a refused reading (%s)", (error, message) => {
    expect(proposalReadRefusal(error)).toBe(message);
  });

  it("reads the proposal again after a 409 discard, otherwise asks to retry", () => {
    expect(discardRefusal(apiError(409))).toEqual({ kind: "decided" });
    expect(discardRefusal(apiError(500))).toEqual({
      kind: "general",
      message: "Não foi possível descartar. Tente de novo.",
    });
  });
});
