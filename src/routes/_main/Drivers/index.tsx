import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/shared/PageHeader";

// Placeholder: this page is replaced by its feature branch.
export const Route = createFileRoute("/_main/Drivers/")({
  component: PlaceholderPage,
});

function PlaceholderPage() {
  return <PageHeader title="All drivers" description="This page is being built." />;
}
