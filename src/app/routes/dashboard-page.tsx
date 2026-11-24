import { PageHeading } from "@/shared/ui/page-heading";

import { navigation } from "../navigation";

export function DashboardPage() {
  return <PageHeading title={navigation.dashboard.label} />;
}
