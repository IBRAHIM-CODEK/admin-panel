// ---------------------------------------------------------------------
// Building blocks for pages meant to be printed or saved as PDF: the
// rental agreement, receipts and tax invoices. When printing, the
// sidebar, the top bar and anything marked data-print-hide are hidden
// (see index.css).
//
//   <PrintableDocument title="Receipt RC-000001" description="..." >
//     <DocumentSection title="Customer">
//       <DocumentLine label="Name" value="Olivia Smith" />
//     </DocumentSection>
//   </PrintableDocument>
// ---------------------------------------------------------------------
import type { ReactNode } from "react";
import { PrinterIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/shared/PageHeader";

interface PrintableDocumentProps {
  title: string;
  description: string;
  children: ReactNode;
}

export function PrintableDocument({ title, description, children }: PrintableDocumentProps) {
  return (
    <article className="mx-auto flex w-full max-w-3xl flex-col gap-6 print:max-w-none print:text-black">
      <PageHeader
        title={title}
        description={description}
        actions={
          <Button
            onClick={() => window.print()}
            data-print-hide
            title="Print, or pick “Save as PDF”"
          >
            <PrinterIcon data-icon="inline-start" />
            Print
          </Button>
        }
      />
      {children}
    </article>
  );
}

// One "label: value" line.
export function DocumentLine({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex gap-2 py-1">
      <dt className="w-32 shrink-0 text-muted-foreground sm:w-44 print:w-44 print:text-gray-600">
        {label}
      </dt>
      <dd className="min-w-0 wrap-anywhere">{value}</dd>
    </div>
  );
}

// A titled group of lines.
export function DocumentSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-1 break-inside-avoid">
      <h2 className="border-b pb-1 font-semibold">{title}</h2>
      <dl className="text-sm">{children}</dl>
    </section>
  );
}
