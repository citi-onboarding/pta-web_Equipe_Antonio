import { useState } from "react";

import { ForwardList } from "@/features/document-triage/components/forward-list";
import { TriageNotices } from "@/features/document-triage/components/triage-notices";
import { triageEyebrow } from "@/features/document-triage/lib/triage-labels";
import type { ForwardBox } from "@/features/document-triage/types/document-forward";
import { PageHeading } from "@/shared/ui/page-heading";

import { useDocumentTriageSource } from "../document-triage-source";
import { navigation } from "../navigation";
import type { PortalRole } from "../navigation";

const tabLabels = {
  received: "Recebidos",
  sent: "Enviados por mim",
} as const;

/** What each role may read: the server enforces it, the page only asks. */
function boxesOf(role: PortalRole): readonly ForwardBox[] {
  if (role === "SELLER") return ["sent"];
  if (role === "FINANCE") return ["received"];
  return ["received", "sent"];
}

export function ForwardedDocumentsPage({ role }: { role: PortalRole }) {
  const source = useDocumentTriageSource();
  const boxes = boxesOf(role);
  const [chosen, setChosen] = useState<ForwardBox>(boxes[0]);
  const box = boxes.includes(chosen) ? chosen : boxes[0];

  return (
    <div className="grid min-w-0 gap-6">
      <PageHeading
        eyebrow={triageEyebrow}
        title={navigation.forwardedDocuments.label}
        subtitle="Documentos fora do padrão que foram encaminhados por vendedores e gerentes."
      />
      <TriageNotices isSample={source.kind === "example"} />
      <div
        role="tablist"
        aria-label="Documentos encaminhados"
        className="flex gap-2"
      >
        {boxes.map((option) => (
          <button
            key={option}
            type="button"
            role="tab"
            aria-selected={option === box}
            onClick={() => setChosen(option)}
            className={`ui-interactive font-display min-h-10 rounded-md border px-4 text-sm font-bold ${
              option === box
                ? "border-azul bg-azul-bg text-ink"
                : "border-line-forte text-ink-muted"
            }`}
          >
            {tabLabels[option]}
          </button>
        ))}
      </div>
      <ForwardList key={box} source={source} box={box} readerRole={role} />
    </div>
  );
}
