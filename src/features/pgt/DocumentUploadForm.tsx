import { useEffect, useRef, useState, type FormEvent } from "react";
import { FileUp } from "lucide-react";
import { uploadDocument } from "./api";
import { documentDateError, type PgtDocument } from "./documents";
import { buttonClass, inputClass, labelClass } from "./ui";

export function DocumentUploadForm({
  counterpartyId, previous, onUploaded, onBusyChange,
}: {
  counterpartyId: string;
  previous?: PgtDocument;
  onUploaded: (result: { document: PgtDocument; reused: boolean }) => Promise<void>;
  onBusyChange: (busy: boolean) => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const request = useRef<AbortController | null>(null);

  useEffect(() => () => request.current?.abort(), []);

  function choose(files: FileList | null) {
    if (!files?.length) return;
    if (files.length !== 1) {
      setError("Choose one file at a time.");
      return;
    }
    setFile(files[0]);
    setError("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (request.current) return;
    const form = new FormData(event.currentTarget);
    const value = (name: string) => String(form.get(name) || "").trim();
    const category = value("category");
    const dates = {
      issue_date: value("issue_date"),
      expiry_date: value("expiry_date"),
      period_start: value("period_start"),
      period_end: value("period_end"),
    };
    const invalid = !file ? "Choose a file to upload." : !file.size ? "The selected file is empty." : !category ? "Enter a document category." : documentDateError(dates);
    if (!file || invalid) {
      setError(invalid);
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    onBusyChange(true);
    setError("");
    setProgress(null);
    try {
      const result = await uploadDocument({
        file, counterparty_id: counterpartyId, category, ...dates, supersedes_id: previous?.id,
      }, setProgress, controller.signal);
      if (!controller.signal.aborted) await onUploaded(result);
    } catch (error) {
      if (!controller.signal.aborted) setError(documentError(error));
    } finally {
      request.current = null;
      if (!controller.signal.aborted) {
        setBusy(false);
        onBusyChange(false);
      }
    }
  }

  return (
    <form className="space-y-3" onSubmit={(event) => void submit(event)}>
      <fieldset disabled={busy} className="space-y-3 disabled:opacity-70">
        <div
          className={`flex min-h-24 flex-col items-center justify-center gap-1 rounded-lg border border-dashed px-3 py-3 text-center text-[13px] ${dragging ? "border-[#1D9E75] bg-[#E7F6EF]" : "border-[#BDD3CA] bg-[#F7FCFA]"}`}
          onDragOver={(event) => {
            event.preventDefault();
            if (!busy) { event.dataTransfer.dropEffect = "copy"; setDragging(true); }
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            if (!busy) choose(event.dataTransfer.files);
          }}
        >
          <FileUp className="h-5 w-5 text-[#1D9E75]" aria-hidden />
          <input ref={inputRef} type="file" className="hidden" onChange={(event) => {
            choose(event.currentTarget.files);
            event.currentTarget.value = "";
          }} />
          <button type="button" className="font-semibold text-[#22634E] underline underline-offset-2" onClick={() => inputRef.current?.click()}>{file ? "Change file" : "Choose file"}</button>
          <span className="max-w-full break-all text-[#64748B]">{file ? file.name : "or drag and drop a file here"}</span>
        </div>
        <label className="block">
          <span className={labelClass}>Category</span>
          <input name="category" className={inputClass} defaultValue={previous?.category} placeholder="e.g. Environmental permit" required />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label><span className={labelClass}>Issue date (optional)</span><input name="issue_date" className={inputClass} type="date" /></label>
          <label><span className={labelClass}>Expiry date (optional)</span><input name="expiry_date" className={inputClass} type="date" /></label>
          <label><span className={labelClass}>Period start (optional)</span><input name="period_start" className={inputClass} type="date" /></label>
          <label><span className={labelClass}>Period end (optional)</span><input name="period_end" className={inputClass} type="date" /></label>
        </div>
      </fieldset>
      {busy ? (
        <div role="status" className="space-y-1 text-[13px] text-[#64748B]">
          <p>{progress === 100 ? "Upload sent. Waiting for the server…" : progress == null ? "Uploading…" : `Uploading ${progress}%`}</p>
          <progress aria-label="Upload progress" max={100} value={progress ?? undefined} className="h-2 w-full accent-[#1D9E75]" />
        </div>
      ) : null}
      {error ? <DocumentError>{error}</DocumentError> : null}
      <button className={buttonClass} type="submit" disabled={busy}>{previous ? "Upload replacement" : "Upload file"}</button>
    </form>
  );
}

export function documentError(error: unknown) {
  return error instanceof Error ? error.message : "The evidence operation could not be completed.";
}

export function DocumentError({ children }: { children: string }) {
  return <p role="alert" className="rounded-lg border border-[#F0D2D2] bg-[#FDF7F7] px-3 py-2 text-[13px] text-[#7A3030]">{children}</p>;
}
