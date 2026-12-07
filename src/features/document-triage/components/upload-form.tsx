import { useId, useState } from "react";
import type { FormEvent } from "react";

import { Button } from "@/shared/ui/button";

import type { DocumentTriageSource } from "../api/document-triage-source";
import { uploadFailureMessage } from "../lib/upload-failure";
import { validateUpload } from "../lib/validate-upload";
import { useUploadDocument } from "../queries/use-upload-document";

export function UploadForm({
  source,
  onUploaded,
}: {
  source: DocumentTriageSource;
  onUploaded: (id: string) => void;
}) {
  const upload = useUploadDocument({ source, onUploaded });
  const [file, setFile] = useState<File>();
  const [refusal, setRefusal] = useState<string | null>(null);
  const id = useId();
  const problem =
    refusal ?? (upload.error ? uploadFailureMessage(upload.error) : null);

  function choose(chosen: File | undefined) {
    upload.reset();
    setFile(chosen);
    setRefusal(chosen ? validateUpload(chosen) : null);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const message = validateUpload(file);
    setRefusal(message);
    if (file && !message) upload.send(file);
  }

  return (
    <form
      noValidate
      onSubmit={submit}
      className="border-line bg-surface-raised flex min-w-0 flex-col gap-4 rounded-lg border p-4 sm:p-6"
    >
      <div className="flex flex-col gap-2">
        <label
          htmlFor={`${id}-file`}
          className="font-display text-ink-muted text-sm font-semibold"
        >
          Documento em PDF
        </label>
        <input
          id={`${id}-file`}
          type="file"
          accept=".pdf,application/pdf"
          disabled={upload.isBusy}
          aria-invalid={refusal ? true : undefined}
          aria-describedby={`${id}-hint ${id}-problem`}
          onChange={(event) => choose(event.target.files?.[0])}
          className="border-line-forte bg-surface text-ink min-h-12 w-full min-w-0 rounded-md border px-3 py-2 text-base disabled:opacity-50"
        />
        <p id={`${id}-hint`} className="text-ink-muted text-sm">
          PDF de até 10 MB
        </p>
        <div id={`${id}-problem`}>
          {problem ? (
            <p role="alert" className="text-bad text-sm font-semibold">
              {problem}
            </p>
          ) : null}
        </div>
      </div>
      <Button type="submit" disabled={upload.isBusy} className="w-fit">
        Enviar
      </Button>
      <p role="status" className="text-ink-muted">
        {upload.isBusy ? "Analisando o documento…" : ""}
      </p>
    </form>
  );
}
