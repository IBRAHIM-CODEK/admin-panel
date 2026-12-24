// ---------------------------------------------------------------------
// Two small buttons, "CSV" and "Excel", that download a table.
// The parent builds the file in onDownload; this shows a spinner while
// it works and a message if it fails.
// ---------------------------------------------------------------------
import { useState } from "react";
import { DownloadIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import { getErrorMessage } from "@/lib/errors";
import type { DownloadFormat } from "@/lib/exportTable";

interface DownloadButtonsProps {
  // What is downloaded, for screen readers: "Download the branch table as CSV".
  what: string;
  onDownload: (format: DownloadFormat) => Promise<void> | void;
  disabled?: boolean;
}

export function DownloadButtons({ what, onDownload, disabled = false }: DownloadButtonsProps) {
  const [busyFormat, setBusyFormat] = useState<DownloadFormat | null>(null);

  async function handleClick(format: DownloadFormat) {
    setBusyFormat(format);
    try {
      await onDownload(format);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setBusyFormat(null);
    }
  }

  const isBusy = busyFormat !== null;

  return (
    <ButtonGroup aria-label={`Download ${what}`}>
      <Button
        size="sm"
        variant="outline"
        disabled={disabled || isBusy}
        aria-label={`Download ${what} as CSV`}
        onClick={() => void handleClick("csv")}
      >
        <DownloadIcon data-icon="inline-start" />
        CSV
      </Button>
      <Button
        size="sm"
        variant="outline"
        disabled={disabled || isBusy}
        aria-label={`Download ${what} as Excel`}
        onClick={() => void handleClick("xlsx")}
      >
        Excel
      </Button>
    </ButtonGroup>
  );
}
