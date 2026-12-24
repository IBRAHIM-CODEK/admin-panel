// ---------------------------------------------------------------------
// Formik field to choose files to upload (photos, PDF or Word), by
// clicking "Choose files" or dropping them on the box. Files that are
// the wrong type or too big are left out, with a message saying why.
// The chosen files are kept in the field as a list of File objects;
// nothing is uploaded until the form is saved.
//
//   <DocumentFilesField name="files" maxFiles={5} />
// ---------------------------------------------------------------------
import { useRef, useState } from "react";
import type { DragEvent } from "react";
import { useField } from "formik";
import { FileTextIcon, ImageIcon, UploadIcon, XIcon } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { formatFileSize } from "@/lib/format";
import {
  checkDocumentFile,
  DOCUMENT_ACCEPT,
  DOCUMENT_RULES_TEXT,
  MAX_DOCUMENTS_PER_REQUEST,
  getDocumentContentType,
} from "@/lib/verificationDocuments";
import { Hint } from "@/components/shared/Hint";

interface DocumentFilesFieldProps {
  name: string;
  // How many more files the request can take (5 minus the files it
  // already has).
  maxFiles: number;
  label?: string;
}

export function DocumentFilesField({ name, maxFiles, label = "Files" }: DocumentFilesFieldProps) {
  const [field, meta, helpers] = useField<File[]>(name);
  const chosenFiles = field.value;
  const showError = meta.touched === true && meta.error !== undefined;

  // Messages about files that were left out.
  const [problems, setProblems] = useState<string[]>([]);
  // True while files are dragged over the box.
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Add the files that pass the checks, up to maxFiles in all.
  function addFiles(newFiles: File[]) {
    const nextFiles = [...chosenFiles];
    const nextProblems: string[] = [];

    for (const file of newFiles) {
      const problem = checkDocumentFile(file);
      if (problem !== "") {
        nextProblems.push(problem);
      } else if (nextFiles.length >= maxFiles) {
        nextProblems.push(
          `${file.name} wasn't added: a request can have ${MAX_DOCUMENTS_PER_REQUEST} files at most.`,
        );
      } else {
        nextFiles.push(file);
      }
    }

    setProblems(nextProblems);
    void helpers.setValue(nextFiles);
    void helpers.setTouched(true, false);
  }

  function removeFile(index: number) {
    const nextFiles = chosenFiles.filter((_file, fileIndex) => fileIndex !== index);
    setProblems([]);
    void helpers.setValue(nextFiles);
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    addFiles(Array.from(event.dataTransfer.files));
  }

  function handleDragOver(event: DragEvent<HTMLDivElement>) {
    // Needed so the browser lets the files be dropped here.
    event.preventDefault();
    setDragging(true);
  }

  const isFull = chosenFiles.length >= maxFiles;
  let dropText = "Drop files here, or";
  if (isFull) {
    dropText = "No room for more files.";
  }

  return (
    <Field data-invalid={showError}>
      <FieldLabel>{label}</FieldLabel>

      <div
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={() => setDragging(false)}
        className={cn(
          "flex flex-col items-center gap-2 rounded-2xl border border-dashed p-4 text-center",
          dragging && "border-primary bg-primary/5",
        )}
      >
        <UploadIcon className="size-5 text-muted-foreground" />
        <p className="text-sm text-muted-foreground">{dropText}</p>
        {!isFull && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => inputRef.current?.click()}
          >
            Choose files
          </Button>
        )}
        {/* The real file picker is hidden; the button above opens it. */}
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={DOCUMENT_ACCEPT}
          className="hidden"
          aria-label="Choose files to upload"
          onChange={(event) => {
            if (event.target.files !== null) {
              addFiles(Array.from(event.target.files));
            }
            // Clear it, so choosing the same file again still works.
            event.target.value = "";
          }}
        />
      </div>

      {chosenFiles.length > 0 && (
        <ul className="flex flex-col gap-2">
          {chosenFiles.map((file, index) => {
            let FileIcon = FileTextIcon;
            if (getDocumentContentType(file).startsWith("image/")) {
              FileIcon = ImageIcon;
            }
            return (
              <li
                key={`${file.name}-${file.size}-${index}`}
                className="flex items-center gap-3 rounded-2xl border px-3 py-2"
              >
                <FileIcon className="size-4 shrink-0 text-muted-foreground" />
                <span className="min-w-0 flex-1 truncate text-sm">{file.name}</span>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {formatFileSize(file.size)}
                </span>
                <Hint text="Take this file off the list. It hasn't been uploaded yet.">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Remove ${file.name}`}
                    onClick={() => removeFile(index)}
                  >
                    <XIcon />
                  </Button>
                </Hint>
              </li>
            );
          })}
        </ul>
      )}

      <FieldDescription>{DOCUMENT_RULES_TEXT}</FieldDescription>
      {problems.map((problem) => (
        <p key={problem} className="text-sm text-destructive">
          {problem}
        </p>
      ))}
      {showError && <FieldError>{meta.error}</FieldError>}
    </Field>
  );
}
