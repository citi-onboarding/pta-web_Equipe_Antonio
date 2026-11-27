import { PageHeading } from "@/shared/ui/page-heading";

import { navigation } from "../navigation";

export function DocumentTriagePage() {
  return <PageHeading title={navigation.triage.label} />;
}
