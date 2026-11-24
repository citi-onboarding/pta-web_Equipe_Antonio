import { PageHeading } from "@/shared/ui/page-heading";

import { navigation } from "../navigation";

export function ContractsPage() {
  return <PageHeading title={navigation.contracts.label} />;
}
