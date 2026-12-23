// ---------------------------------------------------------------------
// Driver complaints page. The table itself lives in ComplaintsListPage,
// which is shared with the Car complaints page.
// ---------------------------------------------------------------------
import { createFileRoute } from "@tanstack/react-router";
import { ComplaintsListPage } from "@/features/complaints/ComplaintsListPage";

export const Route = createFileRoute("/_main/Drivers/Complaints")({
  component: DriverComplaintsPage,
});

function DriverComplaintsPage() {
  return <ComplaintsListPage subjectType="driver" />;
}
