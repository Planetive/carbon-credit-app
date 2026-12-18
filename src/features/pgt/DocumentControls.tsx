import { useState } from "react";
import { Download } from "lucide-react";
import { downloadDocument } from "./api";
import { DocumentError, documentError } from "./DocumentUploadForm";
import { canDownloadDocument, reviewLabels, scanLabels, validityLabels, type PgtDocument } from "./documents";
import { quietButtonClass } from "./ui";

export const smallButton = `${quietButtonClass} !h-8 !px-2.5 !text-[12px]`;

export function DocumentStatus({ document, includeValidity = false }: { document: PgtDocument; includeValidity?: boolean }) {
  const normal = "bg-[#F4F7F6] text-[#475569]";
  const positive = "bg-[#E7F6EF] text-[#0F6E56]";
  const held = "bg-[#FBF6EA] text-[#805719]";
  const negative = "bg-[#FDF0ED] text-[#873737]";
  const pill = "rounded-md px-1.5 py-0.5 text-[11px] font-semibold";
  return (
    <div className="flex flex-wrap gap-1">
      <span className={`${pill} ${document.scan_status === "clean" ? positive : document.scan_status === "unscanned" ? held : negative}`}>{scanLabels[document.scan_status]}</span>
      <span className={`${pill} ${document.review_status === "reviewed" ? positive : document.review_status === "pending" ? held : document.review_status === "rejected" ? negative : normal}`}>{reviewLabels[document.review_status]}</span>
      {includeValidity ? <span className={`${pill} ${document.validity === "expired" ? negative : normal}`}>{validityLabels[document.validity]}</span> : null}
    </div>
  );
}

export function DownloadDocumentButton({ document }: { document: PgtDocument }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (!canDownloadDocument(document)) return null;

  async function download() {
    setBusy(true);
    setError("");
    try {
      saveDocumentAttachment(await downloadDocument(document.id), document.original_filename);
    } catch (error) {
      setError(documentError(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <button className={smallButton} type="button" disabled={busy} onClick={() => void download()}>
        <Download className="h-3.5 w-3.5" aria-hidden />{busy ? "Downloading…" : "Download"}
      </button>
      {error ? <DocumentError>{error}</DocumentError> : null}
    </div>
  );
}

export function saveDocumentAttachment(blob: Blob, filename: string) {
  const url = URL.createObjectURL(new Blob([blob], { type: "application/octet-stream" }));
  const anchor = window.document.createElement("a");
  anchor.href = url;
  // Use stored metadata, not URLs or a server-supplied path. Always force a file attachment.
  anchor.download = filename.replace(/[\u0000-\u001f\u007f/\\]/g, "_").trim() || "evidence-document";
  try {
    window.document.body.append(anchor);
    anchor.click();
  } finally {
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
