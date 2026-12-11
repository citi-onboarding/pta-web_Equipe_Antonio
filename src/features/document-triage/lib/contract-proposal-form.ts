import { ApiError } from "@/shared/lib/api/errors";
import { daysBetween } from "@/shared/lib/civil-date";
import { formatCentsForInput, parseReaisToCents } from "@/shared/lib/currency";

import type {
  ConfirmContractBody,
  ContractProposal,
} from "../types/contract-proposal";
import { isAiSpendLimit } from "./ai-spend-limit";

/** What the manager types; every field is text until it is checked. */
export type ProposalFormValues = {
  number: string;
  customerCode: string;
  startsOn: string;
  endsOn: string;
  noticeDays: string;
  autoRenewal: "" | "yes" | "no";
  paymentTermsDays: string;
  minimumMonthly: string;
  hasAmendment: "" | "yes" | "no";
};

export type ProposalField = keyof ProposalFormValues;
export type ProposalFieldErrors = Partial<Record<ProposalField, string>>;

/** Screen order: the first refused field in it receives the focus. */
export const proposalFieldOrder = [
  "number",
  "customerCode",
  "startsOn",
  "endsOn",
  "noticeDays",
  "autoRenewal",
  "paymentTermsDays",
  "minimumMonthly",
  "hasAmendment",
] as const satisfies readonly ProposalField[];

const MAX_TEXT = 64;
const MAX_DAYS = 3650;
/** The notice the API applies when neither the PDF nor the manager gives one. */
const DEFAULT_NOTICE_DAYS = 30;
const CIVIL_DATE = /^\d{4}-\d{2}-\d{2}$/;
const WHOLE_DAYS = /^\d{1,4}$/;

const messages = {
  required: "Preencha este campo.",
  tooLong: `Use até ${MAX_TEXT} caracteres.`,
  date: "Informe uma data válida.",
  endBeforeStart: "O fim precisa ser depois do início",
  days: `Use um número inteiro de dias, de 0 a ${MAX_DAYS}.`,
  noticeNotShorter: "O aviso precisa ser menor que a vigência.",
  noticeErased: "Informe o aviso prévio.",
  defaultNoticeNotShorter:
    "Sem aviso, valem 30 dias, e o aviso precisa ser menor que a vigência.",
  choice: "Escolha Sim ou Não.",
  money: "Use um valor em reais, como 35.000,00, até 21.474.836,47.",
} as const;

function choice(value: boolean | null): ProposalFormValues["autoRenewal"] {
  if (value === null) return "";
  return value ? "yes" : "no";
}

/** The proposal as form text. A value the AI did not find stays empty. */
export function initialProposalValues(
  proposal: ContractProposal,
): ProposalFormValues {
  return {
    number: proposal.number ?? "",
    customerCode: proposal.customerCode,
    startsOn: proposal.startsOn ?? "",
    endsOn: proposal.endsOn ?? "",
    noticeDays: proposal.noticeDays === null ? "" : String(proposal.noticeDays),
    autoRenewal: choice(proposal.autoRenewal),
    paymentTermsDays:
      proposal.paymentTermsDays === null
        ? ""
        : String(proposal.paymentTermsDays),
    minimumMonthly:
      proposal.minimumMonthlyCents === null
        ? ""
        : formatCentsForInput(proposal.minimumMonthlyCents),
    hasAmendment: choice(proposal.hasAmendment),
  };
}

function isCivilDate(value: string): boolean {
  if (!CIVIL_DATE.test(value)) return false;
  try {
    daysBetween(value, value);
    return true;
  } catch {
    return false;
  }
}

function wholeDays(value: string): number | null {
  const text = value.trim();
  if (!WHOLE_DAYS.test(text)) return null;
  const days = Number(text);
  return days <= MAX_DAYS ? days : null;
}

function text(value: string): { value: string } | { error: string } {
  const trimmed = value.trim();
  if (!trimmed) return { error: messages.required };
  if (trimmed.length > MAX_TEXT) return { error: messages.tooLong };
  return { value: trimmed };
}

/**
 * Checks the form with the same rules as the API, so a common mistake never
 * leaves the browser. A valid form becomes the confirmation body; the notice
 * is left out only when the proposal had none and the field stayed empty.
 */
export function checkProposalForm(
  values: ProposalFormValues,
  proposal: ContractProposal,
): { body: ConfirmContractBody } | { errors: ProposalFieldErrors } {
  const errors: ProposalFieldErrors = {};

  const number = text(values.number);
  if ("error" in number) errors.number = number.error;
  const customerCode = text(values.customerCode);
  if ("error" in customerCode) errors.customerCode = customerCode.error;

  const datesValid = isCivilDate(values.startsOn) && isCivilDate(values.endsOn);
  if (!isCivilDate(values.startsOn)) errors.startsOn = messages.date;
  if (!isCivilDate(values.endsOn)) errors.endsOn = messages.date;
  const term = datesValid ? daysBetween(values.startsOn, values.endsOn) : null;
  if (term !== null && term <= 0) errors.endsOn = messages.endBeforeStart;

  let noticeDays: number | undefined;
  if (values.noticeDays.trim() === "") {
    if (proposal.noticeDays !== null) errors.noticeDays = messages.noticeErased;
    else if (term !== null && term > 0 && DEFAULT_NOTICE_DAYS >= term)
      errors.noticeDays = messages.defaultNoticeNotShorter;
  } else {
    const days = wholeDays(values.noticeDays);
    if (days === null) errors.noticeDays = messages.days;
    else if (term !== null && term > 0 && days >= term)
      errors.noticeDays = messages.noticeNotShorter;
    else noticeDays = days;
  }

  if (values.autoRenewal === "") errors.autoRenewal = messages.choice;

  let paymentTermsDays: number | null = null;
  if (values.paymentTermsDays.trim() === "")
    errors.paymentTermsDays = messages.required;
  else {
    paymentTermsDays = wholeDays(values.paymentTermsDays);
    if (paymentTermsDays === null) errors.paymentTermsDays = messages.days;
  }

  let minimumMonthlyCents: number | null = null;
  if (values.minimumMonthly.trim() === "")
    errors.minimumMonthly = messages.required;
  else {
    minimumMonthlyCents = parseReaisToCents(values.minimumMonthly);
    if (minimumMonthlyCents === null) errors.minimumMonthly = messages.money;
  }

  if (values.hasAmendment === "") errors.hasAmendment = messages.choice;

  if (
    Object.keys(errors).length > 0 ||
    "error" in number ||
    "error" in customerCode ||
    paymentTermsDays === null ||
    minimumMonthlyCents === null
  ) {
    return { errors: ordered(errors) };
  }

  return {
    body: {
      customerCode: customerCode.value,
      number: number.value,
      startsOn: values.startsOn,
      endsOn: values.endsOn,
      ...(noticeDays === undefined ? {} : { noticeDays }),
      autoRenewal: values.autoRenewal === "yes",
      paymentTermsDays,
      minimumMonthlyCents,
      hasAmendment: values.hasAmendment === "yes",
    },
  };
}

function ordered(errors: ProposalFieldErrors): ProposalFieldErrors {
  const result: ProposalFieldErrors = {};
  for (const field of proposalFieldOrder) {
    const message = errors[field];
    if (message) result[field] = message;
  }
  return result;
}

function detailOf(error: unknown): string | undefined {
  if (!(error instanceof ApiError)) return undefined;
  const body: unknown = error.body;
  return typeof body === "object" &&
    body !== null &&
    "detail" in body &&
    typeof body.detail === "string"
    ? body.detail
    : undefined;
}

function statusOf(error: unknown): number | undefined {
  return error instanceof ApiError ? error.status : undefined;
}

export type ConfirmRefusal =
  | { kind: "field"; field: ProposalField; message: string }
  | { kind: "decided" }
  | { kind: "general"; message: string };

/**
 * The API's known refusals (pta-back S3-04 at 164af88, `create-contract-
 * proposal.ts`) name no field, only a status and a detail text; each known
 * pair is put beside its field. An unknown text falls back to a general
 * message, so a changed text never hides the refusal.
 */
const fieldRefusals: readonly {
  status: number;
  detail: string;
  field: ProposalField;
  message: string;
}[] = [
  {
    status: 422,
    detail: "The end must be after the start.",
    field: "endsOn",
    message: messages.endBeforeStart,
  },
  {
    status: 422,
    detail: "Aviso maior que a vigência.",
    field: "noticeDays",
    message: messages.noticeNotShorter,
  },
  {
    status: 422,
    detail: "Confirm the notice days read from the PDF.",
    field: "noticeDays",
    message: messages.noticeErased,
  },
  {
    status: 422,
    detail: "The customer does not exist.",
    field: "customerCode",
    message: "Cliente não encontrado no cadastro.",
  },
  {
    status: 409,
    detail: "Contract number already exists.",
    field: "number",
    message: "Já existe um contrato com este número.",
  },
];

export function confirmRefusal(error: unknown): ConfirmRefusal {
  const status = statusOf(error);
  const detail = detailOf(error);
  const known = fieldRefusals.find(
    (refusal) => refusal.status === status && refusal.detail === detail,
  );
  if (known)
    return { kind: "field", field: known.field, message: known.message };
  if (status === 409) return { kind: "decided" };
  if (status === 422)
    return {
      kind: "general",
      message: "O servidor recusou os dados. Confira os campos.",
    };
  if (status === 403)
    return {
      kind: "general",
      message: "Você não tem acesso para confirmar este contrato.",
    };
  if (status === 404)
    return { kind: "general", message: "Proposta não encontrada." };
  // The contract may have been saved before the answer was lost.
  return {
    kind: "general",
    message:
      "Não foi possível confirmar. Confira a lista de contratos antes de tentar de novo.",
  };
}

export function discardRefusal(
  error: unknown,
): { kind: "decided" } | { kind: "general"; message: string } {
  if (statusOf(error) === 409) return { kind: "decided" };
  return {
    kind: "general",
    message: "Não foi possível descartar. Tente de novo.",
  };
}

/** Why `Propor cadastro` did not lead to a proposal. */
export function proposalRequestFailure(error: unknown): string {
  // The API may still finish and store the proposal; asking again returns it.
  // A `DOMException` is not an `Error` in every environment, so check the name.
  if (
    typeof error === "object" &&
    error !== null &&
    "name" in error &&
    error.name === "TimeoutError"
  )
    return "A leitura pode ainda estar em andamento. Espere um pouco e clique de novo: a proposta pronta abre sem nova leitura.";
  if (error instanceof Error && isAiSpendLimit(error))
    return "Limite de uso da IA atingido. Avise o administrador.";
  if (isInProgress(error))
    return "A leitura deste contrato já está em andamento. Espere um pouco e clique de novo.";
  switch (statusOf(error)) {
    case 429:
      return "Você atingiu o limite de leituras de PDF por hora. Tente novamente mais tarde.";
    case 503:
      return "A leitura do PDF está indisponível agora";
    case 409:
      return "Este PDF já teve uma proposta confirmada ou descartada.";
    case 403:
      return "Você não tem acesso para propor este cadastro.";
    default:
      return "Não foi possível criar a proposta. Tente de novo.";
  }
}

// The API's problem type for a PDF another server instance is reading.
const inProgressType =
  "https://node-boilerplate.dev/problems/contract-proposal-in-progress";

function isInProgress(error: unknown): boolean {
  if (!(error instanceof ApiError) || error.status !== 409) return false;
  const body: unknown = error.body;
  return (
    typeof body === "object" &&
    body !== null &&
    "type" in body &&
    body.type === inProgressType
  );
}

/** A refused reading of the proposal, or `undefined` for a retryable failure. */
export function proposalReadRefusal(error: unknown): string | undefined {
  switch (statusOf(error)) {
    case 400:
    case 404:
      return "Proposta não encontrada.";
    case 403:
      return "Você não tem acesso a esta proposta.";
    default:
      return undefined;
  }
}
