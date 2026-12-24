// ---------------------------------------------------------------------
// Shown at the top of a detail page when the record was deleted (moved
// to the Archive). Archived records can't be changed until restored.
// ---------------------------------------------------------------------
import { Link } from "@tanstack/react-router";
import { ArchiveIcon } from "lucide-react";
import { formatDateTime } from "@/lib/format";
import { useHasPermission } from "@/store/hooks";

interface ArchivedNoticeProps {
  // When it was deleted (deleted_at). null = not archived: shows nothing.
  deletedAt: string | null;
}

export function ArchivedNotice({ deletedAt }: ArchivedNoticeProps) {
  const canSeeArchive = useHasPermission("archive.manage");

  if (deletedAt === null) {
    return null;
  }

  let whatToDo = "Ask an admin with archive access to restore it.";
  if (canSeeArchive) {
    whatToDo = "Restore it from the Archive page to change it again.";
  }

  return (
    <div
      role="status"
      className="flex items-start gap-3 rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm"
    >
      <ArchiveIcon className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden="true" />
      <p>
        This was deleted on {formatDateTime(deletedAt)} and is in the Archive. It can&apos;t be
        changed. {whatToDo}{" "}
        {canSeeArchive && (
          <Link to="/Archive" className="font-medium underline underline-offset-4">
            Open the Archive
          </Link>
        )}
      </p>
    </div>
  );
}
