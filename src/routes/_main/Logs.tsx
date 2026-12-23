import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/shared/PageHeader";

// Placeholder: this page is replaced by its feature branch.
export const Route = createFileRoute("/_main/Logs")({
  component: PlaceholderPage,
});

function PlaceholderPage() {
  return <PageHeader title="Logs" description="This page is being built." />;
}
