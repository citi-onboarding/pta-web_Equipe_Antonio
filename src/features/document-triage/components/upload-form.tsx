import { useId, useState } from "react";
import type { FormEvent } from "react";

import { Button } from "@/shared/ui/button";
import { Icon } from "@/shared/ui/icon";

import type { DocumentTriageSource } from "../api/document-triage-source";
import { ScanLoading } from "./scan-loading";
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
  // A file that passed the checks: the area confirms it instead of asking.
  const added = file !== undefined && refusal === null;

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
      className="border-line bg-surface-raised shadow-card grid min-w-0 justify-items-center rounded-lg border p-4 text-center sm:p-6"
    >
      {/* While the document is analysed the animation takes the place of
          the drop area, which comes back for the next file. */}
      {upload.isBusy ? (
        <ScanLoading fileName={file?.name} />
      ) : (
        <div className="upload-area" data-problem={refusal ? "" : undefined}>
          {added ? (
            <span className="bg-ok-bg text-ok grid size-10 place-items-center rounded-full">
              <Icon name="check" size={22} />
            </span>
          ) : (
            <span className="text-azul">
              <Icon name="upload" size={28} />
            </span>
          )}
          <label
            htmlFor={`${id}-file`}
            className="font-display text-ink text-subtitle mt-2 font-bold"
          >
            {added ? "Documento adicionado" : "Documento em PDF"}
          </label>
          <p className="text-ink-muted max-w-full text-sm break-words">
            {file ? file.name : "Clique para escolher o arquivo"}
          </p>
          <p id={`${id}-hint`} className="text-ink-muted text-caption">
            PDF de até 10 MB
          </p>
          {/* Over the whole area, so a click or a dropped file reaches it. */}
          <input
            id={`${id}-file`}
            type="file"
            accept=".pdf,application/pdf"
            // The field keeps its name when the title says the file was added.
            aria-label="Documento em PDF"
            disabled={upload.isBusy}
            aria-invalid={refusal ? true : undefined}
            aria-describedby={`${id}-hint ${id}-problem`}
            onChange={(event) => choose(event.target.files?.[0])}
            className="absolute inset-0 size-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
          />
        </div>
      )}
      <div id={`${id}-problem`}>
        {problem ? (
          <p role="alert" className="text-bad mt-3 text-sm font-semibold">
            {problem}
          </p>
        ) : null}
      </div>
      <Button
        type="submit"
        // Only a chosen file that passes the checks can be sent.
        disabled={upload.isBusy || !file || refusal !== null}
        className="mt-3 w-full sm:min-h-10 sm:w-45 sm:py-2 sm:text-sm"
      >
        Enviar
      </Button>
    </form>
  );
}
