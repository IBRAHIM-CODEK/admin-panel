import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/shared/PageHeader";

// Placeholder: this page is replaced by its feature branch.
export const Route = createFileRoute("/_main/Notifications")({
  component: PlaceholderPage,
});

function PlaceholderPage() {
  return <PageHeader title="Notifications" description="This page is being built." />;
}
