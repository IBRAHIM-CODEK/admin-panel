import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/shared/PageHeader";

// Placeholder: this page is replaced by its feature branch.
export const Route = createFileRoute("/_main/Drivers/Complaints")({
  component: PlaceholderPage,
});

function PlaceholderPage() {
  return <PageHeader title="Driver complaints" description="This page is being built." />;
}
