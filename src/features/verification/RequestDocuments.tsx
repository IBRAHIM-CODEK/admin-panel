// ---------------------------------------------------------------------
// The files of one verification request, shown in the review pop-up:
// photos as small previews, PDF and Word files as an icon. Click one to
// open it in a new tab (the link works for 10 minutes).
// While the request is pending, reviewers can add files (up to 5 in
// all) and remove a wrong one (with a reason, kept in the logs).
// ---------------------------------------------------------------------
import { useEffect, useState } from "react";
import { Form, Formik } from "formik";
import * as Yup from "yup";
import { toast } from "sonner";
import { FileTextIcon, Trash2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ReasonDialog } from "@/components/shared/ReasonDialog";
import { getErrorMessage } from "@/lib/errors";
import { formatDateTime, formatFileSize } from "@/lib/format";
import { canPreviewDocument, MAX_DOCUMENTS_PER_REQUEST } from "@/lib/verificationDocuments";
import {
  deleteVerificationDocument,
  fetchVerificationDocuments,
  uploadVerificationDocuments,
} from "@/services/verificationService";
import type { VerificationDocumentWithLink } from "@/services/verificationService";
import type { VerificationRequest } from "@/types/database";
import { DocumentFilesField } from "./DocumentFilesField";
import { Hint } from "@/components/shared/Hint";

const addFilesSchema = Yup.object({
  files: Yup.array().min(1, "Choose at least one file"),
});

interface RequestDocumentsProps {
  request: VerificationRequest;
  canReview: boolean;
}

export function RequestDocuments({ request, canReview }: RequestDocumentsProps) {
  const [documents, setDocuments] = useState<VerificationDocumentWithLink[]>([]);
  const [loading, setLoading] = useState(true);
  // Goes up by one to load the files again (after adding or removing).
  const [reloadCount, setReloadCount] = useState(0);
  // The file waiting for a reason before it is removed, or null.
  const [documentToRemove, setDocumentToRemove] = useState<VerificationDocumentWithLink | null>(
    null,
  );

  useEffect(() => {
    let cancelled = false;
    fetchVerificationDocuments(request.id)
      .then((loaded) => {
        if (!cancelled) {
          setDocuments(loaded);
        }
      })
      .catch((error: unknown) => toast.error(getErrorMessage(error)))
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [request.id, reloadCount]);

  function reload() {
    setReloadCount(reloadCount + 1);
  }

  async function handleAddFiles(values: { files: File[] }) {
    const problems = await uploadVerificationDocuments(request, values.files);
    if (problems.length === 0) {
      toast.success("Files added");
    } else {
      toast.error(`Some files didn't upload. ${problems.join(" ")}`);
    }
    reload();
  }

  async function handleRemove(reason: string) {
    if (documentToRemove === null) {
      return;
    }
    try {
      await deleteVerificationDocument(documentToRemove, reason);
      toast.success("File moved to the Archive");
      reload();
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  const isPending = request.status === "pending";
  const canChangeFiles = canReview && isPending;
  const roomLeft = MAX_DOCUMENTS_PER_REQUEST - documents.length;

  let list;
  if (loading) {
    list = <p className="text-sm text-muted-foreground">Loading files...</p>;
  } else if (documents.length === 0) {
    list = <p className="text-sm text-muted-foreground">No files uploaded.</p>;
  } else {
    list = (
      <ul className="grid gap-3 sm:grid-cols-2">
        {documents.map((document) => (
          <DocumentTile
            key={document.id}
            document={document}
            canRemove={canChangeFiles}
            onRemove={() => setDocumentToRemove(document)}
          />
        ))}
      </ul>
    );
  }

  return (
    <section className="flex flex-col gap-3">
      <h3 className="text-sm font-medium">Files</h3>
      {list}

      {/* An older request may have a link instead of uploaded files. */}
      {request.document_url !== null && (
        <a
          href={request.document_url}
          target="_blank"
          rel="noreferrer"
          className="text-sm text-primary hover:underline"
        >
          Open the linked document
        </a>
      )}

      {canChangeFiles && !loading && roomLeft > 0 && (
        <Formik
          initialValues={{ files: [] as File[] }}
          validationSchema={addFilesSchema}
          onSubmit={async (values, helpers) => {
            await handleAddFiles(values);
            helpers.resetForm();
          }}
        >
          {(formik) => (
            <Form noValidate className="flex flex-col gap-3">
              <DocumentFilesField name="files" label="Add files" maxFiles={roomLeft} />
              {formik.values.files.length > 0 && (
                <Button type="submit" size="sm" className="self-end" disabled={formik.isSubmitting}>
                  {formik.isSubmitting ? "Uploading..." : "Upload"}
                </Button>
              )}
            </Form>
          )}
        </Formik>
      )}

      <ReasonDialog
        open={documentToRemove !== null}
        onOpenChange={(open) => {
          if (!open) {
            setDocumentToRemove(null);
          }
        }}
        title="Remove this file?"
        description="The file moves to the Archive (it is kept, and can be restored). Say why; it is kept in the logs."
        confirmLabel="Remove file"
        destructive
        onConfirm={handleRemove}
      />
    </section>
  );
}

interface DocumentTileProps {
  document: VerificationDocumentWithLink;
  canRemove: boolean;
  onRemove: () => void;
}

// One file: a preview (or icon) that opens it, its name, size and date.
function DocumentTile({ document, canRemove, onRemove }: DocumentTileProps) {
  let preview = (
    <span className="flex h-28 items-center justify-center rounded-xl bg-muted">
      <FileTextIcon className="size-8 text-muted-foreground" />
    </span>
  );
  if (document.link !== null && canPreviewDocument(document.content_type)) {
    preview = (
      <img
        src={document.link}
        alt={document.file_name}
        className="h-28 w-full rounded-xl bg-muted object-cover"
      />
    );
  }

  let opener = preview;
  if (document.link !== null) {
    opener = (
      <a href={document.link} target="_blank" rel="noreferrer" title={`Open ${document.file_name}`}>
        {preview}
      </a>
    );
  }

  return (
    <li className="flex flex-col gap-2 rounded-2xl border p-2">
      {opener}
      <div className="flex items-start gap-2 px-1">
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="truncate text-sm">{document.file_name}</span>
          <span className="text-xs text-muted-foreground">
            {formatFileSize(document.size_bytes)} · {formatDateTime(document.created_at)}
          </span>
        </span>
        {canRemove && (
          <Hint text="Moves the file to the Archive. You are asked why first.">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={`Remove ${document.file_name}`}
              onClick={onRemove}
            >
              <Trash2Icon />
            </Button>
          </Hint>
        )}
      </div>
    </li>
  );
}
