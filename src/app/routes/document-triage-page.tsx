import { useNavigate } from "react-router-dom";

import { TriageList } from "@/features/document-triage/components/triage-list";
import { TriageNotices } from "@/features/document-triage/components/triage-notices";
import { UploadForm } from "@/features/document-triage/components/upload-form";
import { triagePath } from "@/features/document-triage/lib/triage-path";
import { PageHeading } from "@/shared/ui/page-heading";

import { useDocumentTriageSource } from "../document-triage-source";
import { navigation } from "../navigation";

export function DocumentTriagePage() {
  const source = useDocumentTriageSource();
  const navigate = useNavigate();

  return (
    <div className="grid min-w-0 gap-6">
      <PageHeading title={navigation.triage.label} />
      <TriageNotices isSample={source.kind === "example"} />
      <UploadForm
        source={source}
        onUploaded={(id) => void navigate(triagePath(id))}
      />
      <TriageList source={source} />
    </div>
  );
}
