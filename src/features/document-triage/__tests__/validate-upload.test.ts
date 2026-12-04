import { describe, expect, it } from "vitest";

import { validateUpload } from "../lib/validate-upload";
import { fileOf } from "./upload-files";

const TEN_MIB = 10 * 1024 * 1024;

describe("validateUpload", () => {
  it.each([
    ["no file", undefined, "Escolha um arquivo PDF."],
    [
      "a photo",
      fileOf("foto.jpg", "image/jpeg", 1_000),
      "Escolha um arquivo PDF.",
    ],
    [
      "another type named .pdf",
      fileOf("foto.pdf", "image/jpeg", 1_000),
      "Escolha um arquivo PDF.",
    ],
    [
      "an untyped file not named .pdf",
      fileOf("pedido.doc", "", 1_000),
      "Escolha um arquivo PDF.",
    ],
    [
      "a 14 MB PDF",
      fileOf("grande.pdf", "application/pdf", 14 * 1024 * 1024),
      "O arquivo passa de 10 MB.",
    ],
    [
      "a PDF one byte above 10 MiB",
      fileOf("grande.pdf", "application/pdf", TEN_MIB + 1),
      "O arquivo passa de 10 MB.",
    ],
    [
      "an empty PDF",
      fileOf("vazio.pdf", "application/pdf", 0),
      "O arquivo está vazio.",
    ],
  ])("refuses %s", (_label, file, message) => {
    expect(validateUpload(file)).toBe(message);
  });

  it.each([
    ["a small PDF", fileOf("pedido.pdf", "application/pdf", 1_200_000)],
    ["a PDF of exactly 10 MiB", fileOf("a.pdf", "application/pdf", TEN_MIB)],
    ["an untyped .PDF", fileOf("PEDIDO.PDF", "", 1_000)],
  ])("accepts %s", (_label, file) => {
    expect(validateUpload(file)).toBeNull();
  });
});
