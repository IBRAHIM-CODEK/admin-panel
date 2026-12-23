// ---------------------------------------------------------------------
// Car complaints page. The table itself lives in ComplaintsListPage,
// which is shared with the Driver complaints page.
// ---------------------------------------------------------------------
import { createFileRoute } from "@tanstack/react-router";
import { ComplaintsListPage } from "@/features/complaints/ComplaintsListPage";

export const Route = createFileRoute("/_main/Cars/Complaints")({
  component: CarComplaintsPage,
});

function CarComplaintsPage() {
  return <ComplaintsListPage subjectType="car" />;
}
