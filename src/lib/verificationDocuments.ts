// ---------------------------------------------------------------------
// Rules for files attached to a verification request (used by the
// service that uploads them and by the forms that pick them).
// The same limits are enforced by the database and the storage bucket
// (supabase/migrations/20261224000000_verification_documents.sql), so
// change both together.
// ---------------------------------------------------------------------

// The private storage bucket the files are kept in.
export const DOCUMENTS_BUCKET = "verification-documents";

// Largest file allowed: 10 MB. Big enough for a phone photo or a
// scanned PDF, small enough to upload quickly.
export const MAX_DOCUMENT_SIZE_MB = 10;
export const MAX_DOCUMENT_SIZE_BYTES = MAX_DOCUMENT_SIZE_MB * 1024 * 1024;

// Most files one request can have: front and back of a licence, a
// passport page, a proof of address... 5 is plenty.
export const MAX_DOCUMENTS_PER_REQUEST = 5;

// How long a link to open a file works: 10 minutes.
export const DOCUMENT_LINK_SECONDS = 10 * 60;

// The allowed file types, and the extensions they usually have. The
// extension is used when the browser doesn't know the type (HEIC photos
// on Windows, for example).
const ALLOWED_TYPES: { contentType: string; extensions: string[] }[] = [
  { contentType: "image/jpeg", extensions: ["jpg", "jpeg", "jfif"] },
  { contentType: "image/png", extensions: ["png"] },
  { contentType: "image/webp", extensions: ["webp"] },
  { contentType: "image/gif", extensions: ["gif"] },
  { contentType: "image/heic", extensions: ["heic"] },
  { contentType: "image/heif", extensions: ["heif"] },
  { contentType: "image/avif", extensions: ["avif"] },
  { contentType: "image/bmp", extensions: ["bmp"] },
  { contentType: "image/tiff", extensions: ["tif", "tiff"] },
  { contentType: "application/pdf", extensions: ["pdf"] },
  {
    contentType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    extensions: ["docx"],
  },
];

// For <input type="file" accept="...">: which files the picker offers.
export const DOCUMENT_ACCEPT = ALLOWED_TYPES.map((type) => {
  const extensions = type.extensions.map((extension) => "." + extension);
  return [type.contentType, ...extensions].join(",");
}).join(",");

// Shown under the picker.
export const DOCUMENT_RULES_TEXT = `Photos (JPG, PNG, HEIC...), PDF or Word (.docx). Up to ${MAX_DOCUMENTS_PER_REQUEST} files, ${MAX_DOCUMENT_SIZE_MB} MB each.`;

function getExtension(fileName: string): string {
  const dot = fileName.lastIndexOf(".");
  if (dot === -1) {
    return "";
  }
  return fileName.slice(dot + 1).toLowerCase();
}

// The file's type as the storage bucket expects it, or "" if the file
// is not one of the allowed types.
export function getDocumentContentType(file: File): string {
  for (const type of ALLOWED_TYPES) {
    if (file.type === type.contentType) {
      return type.contentType;
    }
  }
  const extension = getExtension(file.name);
  for (const type of ALLOWED_TYPES) {
    if (type.extensions.includes(extension)) {
      return type.contentType;
    }
  }
  return "";
}

// What is wrong with this file, or "" if it can be uploaded.
export function checkDocumentFile(file: File): string {
  if (getDocumentContentType(file) === "") {
    return `${file.name} isn't a photo, PDF or Word (.docx) file.`;
  }
  if (file.size === 0) {
    return `${file.name} is empty.`;
  }
  if (file.size > MAX_DOCUMENT_SIZE_BYTES) {
    return `${file.name} is bigger than ${MAX_DOCUMENT_SIZE_MB} MB.`;
  }
  return "";
}

// Photos can be shown as a small preview; other files get an icon.
// (Browsers can't show HEIC or TIFF, so those get an icon too.)
export function canPreviewDocument(contentType: string): boolean {
  const previewTypes = [
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/gif",
    "image/avif",
    "image/bmp",
  ];
  return previewTypes.includes(contentType);
}

// A safe name for the file in storage: letters, numbers, dots and
// dashes only, with a random part so two files never clash.
// "Licence (front).JPG" -> "6f1c...-Licence-front-.JPG"
export function makeStorageFileName(fileName: string): string {
  const safeName = fileName.replace(/[^A-Za-z0-9._-]+/g, "-").slice(-100);
  return `${crypto.randomUUID()}-${safeName}`;
}
