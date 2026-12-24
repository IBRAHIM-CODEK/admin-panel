// ---------------------------------------------------------------------
// The title row at the top of every page.
// Put buttons (like "Add user") in `actions`. A "Guide" button that
// explains the page is added by itself when the page has a guide in
// src/config/pageGuides.ts.
// ---------------------------------------------------------------------
import type { ReactNode } from "react";
import { PageGuideButton } from "./PageGuideButton";

interface PageHeaderProps {
  title: string;
  description?: string;
  actions?: ReactNode;
}

export function PageHeader({ title, description, actions }: PageHeaderProps) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <PageGuideButton />
        {actions}
      </div>
    </div>
  );
}
