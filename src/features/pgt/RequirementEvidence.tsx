import { useState, type FormEvent } from "react";
import { Paperclip } from "lucide-react";
import { FieldHint } from "@/features/financing-register/FieldHint";
import { PGT_FIELD_HELP } from "./fieldHelp";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { DocumentStatus, DownloadDocumentButton, smallButton } from "./DocumentControls";
import { DocumentError, DocumentUploadForm, documentError } from "./DocumentUploadForm";
import { canLinkDocument, linksForRequirement, reviewLabels, scanLabels, type DocumentLink, type DocumentTarget, type PgtDocument } from "./documents";
import { buttonClass, inputClass, labelClass } from "./ui";
import type { EvidenceDocuments } from "./useEvidenceDocuments";

export function RequirementEvidence({
  evidence, target, counterpartyId, canEdit, legacyReference,
}: {
  evidence: EvidenceDocuments;
  target: DocumentTarget;
  counterpartyId: string;
  canEdit: boolean;
  legacyReference?: string | null;
}) {
  const [notice, setNotice] = useState("");
  const linked = linksForRequirement(evidence.links.data ?? [], target);
  return (
    <section className="mt-3 space-y-2 border-t border-[#E7F0EC] pt-3" aria-label="Requirement evidence">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h5 className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#334155]">
          Supporting evidence
          <FieldHint label="Supporting evidence" text={PGT_FIELD_HELP.supportingEvidence} />
        </h5>
        {canEdit && evidence.links.data ? (
          <AttachEvidenceDialog evidence={evidence} target={target} counterpartyId={counterpartyId} linked={linked} onDone={setNotice} />
        ) : null}
      </div>
      {evidence.links.isPending ? <p className="text-[12px] text-[#64748B]">Loading linked evidence…</p> : null}
      {evidence.links.isError && !evidence.links.data ? (
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-[12px] text-[#7A3030]">Linked evidence could not be loaded.</p>
          <button type="button" className={smallButton} disabled={evidence.links.isFetching} onClick={() => void evidence.links.refetch()}>Retry</button>
        </div>
      ) : null}
      {evidence.links.data && linked.length === 0 ? <p className="text-[12px] text-[#64748B]">No files linked to this requirement.</p> : null}
      {legacyReference ? <p className="break-all text-[12px] text-[#64748B]"><span className="font-semibold">Metadata only · Legacy reference:</span> {legacyReference}</p> : null}
      {notice ? <p role="status" className="text-[12px] text-[#0F6E56]">{notice}</p> : null}
      {linked.map((link) => <LinkedEvidenceRow key={link.id} link={link} canEdit={canEdit} evidence={evidence} />)}
    </section>
  );
}

export function LinkedEvidenceRow({
  link, evidence, canEdit, targetLabel,
}: { link: DocumentLink; evidence: EvidenceDocuments; canEdit: boolean; targetLabel?: string }) {
  const [error, setError] = useState("");
  async function unlink() {
    setError("");
    try { await evidence.detach(link); } catch (error) { setError(documentError(error)); }
  }
  const document = link.document;
  return (
    <div className="space-y-2 rounded-lg border border-[#E7F0EC] bg-[#F7FCFA] px-3 py-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0 space-y-1">
          <p className="break-all text-[13px] font-semibold text-[#10221C]">{document.original_filename} <span className="text-[11px] text-[#64748B]">· v{document.version}</span></p>
          {targetLabel ? <p className="break-words text-[12px] text-[#64748B]">{targetLabel}</p> : null}
          <DocumentStatus document={document} />
        </div>
        <div className="flex flex-wrap items-start gap-1">
          {!targetLabel ? <DownloadDocumentButton document={document} /> : null}
          {canEdit ? <button className={smallButton} type="button" disabled={evidence.linkBusy} onClick={() => void unlink()}>Unlink</button> : null}
        </div>
      </div>
      {error ? <DocumentError>{error}</DocumentError> : null}
    </div>
  );
}

function AttachEvidenceDialog({
  evidence, target, counterpartyId, linked, onDone,
}: { evidence: EvidenceDocuments; target: DocumentTarget; counterpartyId: string; linked: DocumentLink[]; onDone: (notice: string) => void }) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"reuse" | "upload">("reuse");
  const [busy, setBusy] = useState(false);
  const [uploaded, setUploaded] = useState<PgtDocument>();
  const [error, setError] = useState("");
  function changeOpen(next: boolean) {
    if (busy) return;
    setOpen(next);
    setMode("reuse");
    setError("");
    setUploaded(undefined);
  }

  async function attach(document: PgtDocument, uploadedMessage?: string) {
    setBusy(true);
    setError("");
    try {
      if (!linked.some((item) => item.document_id === document.id)) {
        await evidence.attach(target, document.id);
      }
      onDone(uploadedMessage || "File linked to this requirement.");
      setOpen(false);
    } catch (error) {
      if (uploadedMessage) {
        setUploaded(document);
        setMode("reuse");
      }
      setError(`${uploadedMessage ? "The file is in the register, but was not linked. " : ""}${documentError(error)}`);
    } finally {
      setBusy(false);
    }
  }
  const documents = evidence.documents.data ?? [];
  const options = (uploaded && !documents.some((item) => item.id === uploaded.id) ? [uploaded, ...documents] : documents)
    .filter((document) => canLinkDocument(document) && !linked.some((item) => item.document_id === document.id));

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger asChild>
        <button type="button" className={smallButton}><Paperclip className="h-3.5 w-3.5" aria-hidden />Attach evidence</button>
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>Attach evidence</DialogTitle>
        <DialogDescription>Link a file to this requirement. Attaching evidence does not change the answer.</DialogDescription>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={smallButton} aria-pressed={mode === "reuse"} disabled={busy} onClick={() => setMode("reuse")}>Use existing file</button>
          <button type="button" className={smallButton} aria-pressed={mode === "upload"} disabled={busy} onClick={() => setMode("upload")}>Upload new file</button>
        </div>
        {mode === "reuse" ? (
          <>
            {evidence.documents.isPending ? <p className="text-[13px] text-[#64748B]">Loading counterparty documents…</p> : null}
            {evidence.documents.isError ? <button type="button" className={smallButton} onClick={() => void evidence.documents.refetch()}>Retry loading documents</button> : null}
            <ReuseDocumentForm key={uploaded?.id} initialId={uploaded?.id} documents={options} disabled={busy || evidence.linkBusy} onSelect={(document) => attach(document)} />
          </>
        ) : (
          <DocumentUploadForm counterpartyId={counterpartyId} onBusyChange={setBusy} onUploaded={async ({ document, reused }) => {
            await evidence.rememberUpload(document);
            if (!canLinkDocument(document)) {
              setMode("reuse");
              setError("The file is in the register but this version is not available to link.");
              return;
            }
            await attach(document, reused ? "Existing file reused and linked to this requirement." : "Uploaded file linked to this requirement.");
          }} />
        )}
        {error ? <DocumentError>{error}</DocumentError> : null}
      </DialogContent>
    </Dialog>
  );
}

function ReuseDocumentForm({ initialId, documents, disabled, onSelect }: {
  initialId?: string;
  documents: PgtDocument[];
  disabled: boolean;
  onSelect: (document: PgtDocument) => Promise<void>;
}) {
  const [selectedId, setSelectedId] = useState(initialId ?? "");
  const selected = documents.find((item) => item.id === selectedId);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!disabled && selected) void onSelect(selected);
  }
  return (
    <form className="space-y-3" onSubmit={submit}>
      <label className="block">
        <span className={labelClass}>Counterparty file</span>
        <select className={inputClass} value={selected ? selectedId : ""} onChange={(event) => setSelectedId(event.target.value)} disabled={disabled || documents.length === 0}>
          <option value="">{documents.length ? "Select a file" : "No available files to link"}</option>
          {documents.map((document) => <option key={document.id} value={document.id}>{document.original_filename} · v{document.version} · {scanLabels[document.scan_status]} · {reviewLabels[document.review_status]}</option>)}
        </select>
      </label>
      <button className={buttonClass} type="submit" disabled={!selected || disabled}>Link file</button>
    </form>
  );
}
