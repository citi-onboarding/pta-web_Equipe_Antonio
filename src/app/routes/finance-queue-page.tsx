import { PageHeading } from "@/shared/ui/page-heading";

import { navigation } from "../navigation";

export function FinanceQueuePage() {
  return <PageHeading title={navigation.financeQueue.label} />;
}
