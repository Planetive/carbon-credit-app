import { ChangeEvent, useEffect, useState } from "react";

import {
  ImportBatch,
  ImportFieldCatalog,
  ImportPreview,
  ImportRevision,
  ImportSheet,
  ImportUpload,
  acceptImportRevision,
  commitImport,
  listImportFields,
  listImportHeaders,
  listImportRevisions,
  listImports,
  previewImport,
  rejectImportRevision,
  uploadWorkbook,
} from "./api";
import { IMPORT_RECORD_LABELS, MappingDraft, fieldLabel, mappingFromDraft } from "./importRules";

function messageFrom(error: unknown): string {
  const raw = error instanceof Error ? error.message : "The import could not be completed.";
  try {
    const parsed = JSON.parse(raw) as { detail?: string };
    if (typeof parsed.detail === "string") return parsed.detail;
  } catch {
    // The response was already plain text.
  }
  return raw;
}

function shown(value: string | null | undefined): string {
  return value == null || value === "" ? "—" : value;
}

function blankDraft(name: string, recordType: string, sheetName: string, fields: string[]): MappingDraft {
  const modes: MappingDraft["modes"] = {};
  const columns: Record<string, string> = {};
  const constants: Record<string, string> = {};
  fields.forEach((field) => {
    modes[field] = "unset";
    columns[field] = "";
    constants[field] = "";
  });
  return {
    name,
    recordType,
    sheetName,
    headerRow: "1",
    startRow: "",
    endRow: "",
    modes,
    columns,
    constants,
  };
}

function sourceLabel(cellRef: string, origin?: string): string {
  if (origin === "constant" || cellRef.indexOf("constant:") === 0) return "Fixed value";
  return cellRef;
}

export default function ImportReview({ facilityId, canEdit }: { facilityId: string; canEdit: boolean }) {
  const [catalog, setCatalog] = useState<ImportFieldCatalog["record_types"]>({});
  const [uploaded, setUploaded] = useState<ImportUpload | null>(null);
  const [drafts, setDrafts] = useState<MappingDraft[]>([blankDraft("operational-import", "production", "", [])]);
  const [headerSets, setHeaderSets] = useState<ImportSheet["headers"][]>([]);
  const [previews, setPreviews] = useState<ImportPreview[]>([]);
  const [history, setHistory] = useState<ImportBatch[]>([]);
  const [revisions, setRevisions] = useState<ImportRevision[]>([]);
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  async function refresh() {
    const [batches, pending] = await Promise.all([
      listImports(facilityId),
      listImportRevisions("pending"),
    ]);
    setHistory(batches);
    setRevisions(pending);
  }

  useEffect(() => {
    let cancelled = false;
    listImportFields()
      .then((result) => {
        if (!cancelled) setCatalog(result.record_types);
      })
      .catch((exc: unknown) => {
        if (!cancelled) setError(messageFrom(exc));
      });
    refresh().catch((exc: unknown) => {
      if (!cancelled) setError(messageFrom(exc));
    });
    return () => {
      cancelled = true;
    };
  }, [facilityId]);

  useEffect(() => {
    const fields = catalog.production || [];
    if (fields.length === 0) return;
    setDrafts((current) => current.map((draft) => {
      const known = catalog[draft.recordType] || fields;
      const modes = { ...draft.modes };
      const columns = { ...draft.columns };
      const constants = { ...draft.constants };
      known.forEach((field) => {
        if (!modes[field]) modes[field] = "unset";
        if (columns[field] == null) columns[field] = "";
        if (constants[field] == null) constants[field] = "";
      });
      return { ...draft, modes, columns, constants };
    }));
  }, [catalog]);

  function updateDraft(index: number, patch: Partial<MappingDraft>) {
    setDrafts((current) => current.map((draft, item) => (item === index ? { ...draft, ...patch } : draft)));
    setPreviews([]);
  }

  async function loadHeaders(index: number, fileId: string, sheetName: string, headerRow: string) {
    const row = Number(headerRow);
    if (!sheetName || !Number.isInteger(row) || row < 1) return;
    try {
      const result = await listImportHeaders(fileId, sheetName, row);
      setHeaderSets((current) => {
        const next = current.slice();
        next[index] = result.headers;
        return next;
      });
    } catch (exc: unknown) {
      setError(messageFrom(exc));
    }
  }

  async function onFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setBusy(true);
    setError("");
    setNotice("");
    setPreviews([]);
    try {
      const result = await uploadWorkbook(file);
      const sheet = result.worksheets[0];
      setUploaded(result);
      setDrafts((current) => current.map((draft) => ({ ...draft, sheetName: draft.sheetName || sheet?.name || "" })));
      setHeaderSets(result.worksheets.length ? [sheet?.headers || []] : []);
    } catch (exc: unknown) {
      setError(messageFrom(exc));
    } finally {
      setBusy(false);
    }
  }

  function preparedMappings() {
    const prepared = drafts.map((draft) => mappingFromDraft(draft));
    const failed = prepared.find((item) => "message" in item);
    if (failed && "message" in failed) return failed;
    const mappings = prepared.flatMap((item) => ("mapping" in item ? [item.mapping] : []));
    const names = mappings.map((item) => item.name);
    if (new Set(names).size !== names.length) return { message: "Each mapping needs its own name." };
    return { mappings };
  }

  async function onPreview() {
    if (!uploaded || facilityId === "all") return;
    const prepared = preparedMappings();
    if ("message" in prepared) {
      setError(prepared.message);
      return;
    }
    setBusy(true);
    setError("");
    try {
      const result = await previewImport(facilityId, uploaded.file_id, prepared.mappings);
      setPreviews(result.mappings);
      setNotice("Preview only. No accepted operational records were written.");
    } catch (exc: unknown) {
      setError(messageFrom(exc));
    } finally {
      setBusy(false);
    }
  }

  async function onCommit() {
    if (!uploaded || facilityId === "all") return;
    const prepared = preparedMappings();
    if ("message" in prepared) {
      setError(prepared.message);
      return;
    }
    setBusy(true);
    setError("");
    try {
      const result = await commitImport(facilityId, uploaded.file_id, prepared.mappings);
      setNotice(
        `Import saved. ${result.created_count} accepted, ${result.skipped_count} unchanged, ${result.revision_count} pending review.`,
      );
      setPreviews([]);
      await refresh();
    } catch (exc: unknown) {
      setError(messageFrom(exc));
    } finally {
      setBusy(false);
    }
  }

  async function review(id: string, decision: "accept" | "reject") {
    const reason = (reasons[id] || "").trim();
    setBusy(true);
    setError("");
    try {
      if (decision === "accept") await acceptImportRevision(id, reason);
      else await rejectImportRevision(id, reason);
      setNotice(decision === "accept" ? "Revision accepted." : "Revision rejected. The accepted value is unchanged.");
      await refresh();
    } catch (exc: unknown) {
      setError(messageFrom(exc));
    } finally {
      setBusy(false);
    }
  }

  function addMapping() {
    const fields = catalog.production || [];
    const sheetName = uploaded?.worksheets[0]?.name || "";
    setDrafts((current) => [
      ...current,
      blankDraft(`operational-import-${current.length + 1}`, "production", sheetName, fields),
    ]);
    setHeaderSets((current) => [...current, uploaded?.worksheets[0]?.headers || []]);
    setPreviews([]);
  }

  return (
    <div className="space-y-6">
      {facilityId === "all" && (
        <p className="rounded-md border border-border bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
          Select a site before uploading a workbook.
        </p>
      )}
      {error && <p className="text-sm text-destructive">{error}</p>}
      {notice && <p className="text-sm text-muted-foreground">{notice}</p>}

      <section className="rounded-xl border border-border bg-card p-5 space-y-4">
        <h3 className="text-lg font-semibold">Workbook</h3>
        <label className="block text-sm">
          <span className="mb-1 block text-muted-foreground">Workbook file</span>
          <input
            aria-label="Workbook file"
            type="file"
            accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            disabled={!canEdit || facilityId === "all" || busy}
            onChange={onFile}
          />
        </label>
        {uploaded && (
          <p className="text-sm text-muted-foreground">
            {uploaded.original_filename} · {uploaded.byte_size} bytes · {uploaded.content_sha256.slice(0, 12)}
          </p>
        )}
      </section>

      {drafts.map((draft, index) => {
        const fields = catalog[draft.recordType] || [];
        const headers = headerSets[index] || [];
        return (
          <section key={`mapping-${index}`} className="rounded-xl border border-border bg-card p-5 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-lg font-semibold">Mapping {index + 1}</h3>
              {drafts.length > 1 && (
                <button
                  type="button"
                  className="rounded-md border border-input px-3 py-2 text-sm"
                  onClick={() => {
                    setDrafts((current) => current.filter((_, item) => item !== index));
                    setHeaderSets((current) => current.filter((_, item) => item !== index));
                    setPreviews([]);
                  }}
                >
                  Remove mapping
                </button>
              )}
            </div>
            <label className="block text-sm">
              <span className="mb-1 block text-muted-foreground">Mapping name</span>
              <input
                aria-label={`Mapping ${index + 1} name`}
                className="w-full rounded-md border border-input bg-background px-3 py-2"
                value={draft.name}
                disabled={!canEdit}
                onChange={(event) => updateDraft(index, { name: event.target.value })}
              />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block text-muted-foreground">Record type</span>
              <select
                aria-label={`Mapping ${index + 1} record type`}
                className="w-full rounded-md border border-input bg-background px-3 py-2"
                value={draft.recordType}
                onChange={(event) => updateDraft(index, { recordType: event.target.value })}
              >
                {Object.keys(catalog).map((key) => (
                  <option key={key} value={key}>
                    {IMPORT_RECORD_LABELS[key] || fieldLabel(key)}
                  </option>
                ))}
              </select>
            </label>
            {uploaded && uploaded.worksheets.length > 0 && (
              <label className="block text-sm">
                <span className="mb-1 block text-muted-foreground">Worksheet</span>
                <select
                  aria-label={`Mapping ${index + 1} worksheet`}
                  className="w-full rounded-md border border-input bg-background px-3 py-2"
                  value={draft.sheetName}
                  onChange={(event) => {
                    const sheetName = event.target.value;
                    updateDraft(index, { sheetName });
                    const sheet = uploaded.worksheets.find((item) => item.name === sheetName);
                    if (draft.headerRow === "1" && sheet) {
                      setHeaderSets((current) => {
                        const next = current.slice();
                        next[index] = sheet.headers;
                        return next;
                      });
                    } else if (uploaded) {
                      loadHeaders(index, uploaded.file_id, sheetName, draft.headerRow);
                    }
                  }}
                >
                  {uploaded.worksheets.map((item) => (
                    <option key={item.name} value={item.name}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="block text-sm">
                <span className="mb-1 block text-muted-foreground">Header row</span>
                <input
                  aria-label={`Mapping ${index + 1} header row`}
                  className="w-full rounded-md border border-input bg-background px-3 py-2"
                  value={draft.headerRow}
                  onChange={(event) => updateDraft(index, { headerRow: event.target.value })}
                  onBlur={() => uploaded && loadHeaders(index, uploaded.file_id, draft.sheetName, draft.headerRow)}
                />
              </label>
              <label className="block text-sm">
                <span className="mb-1 block text-muted-foreground">Starting row</span>
                <input
                  aria-label={`Mapping ${index + 1} starting row`}
                  className="w-full rounded-md border border-input bg-background px-3 py-2"
                  value={draft.startRow}
                  placeholder="Below the header"
                  onChange={(event) => updateDraft(index, { startRow: event.target.value })}
                />
              </label>
              <label className="block text-sm">
                <span className="mb-1 block text-muted-foreground">Ending row</span>
                <input
                  aria-label={`Mapping ${index + 1} ending row`}
                  className="w-full rounded-md border border-input bg-background px-3 py-2"
                  value={draft.endRow}
                  placeholder="Through the last mapped row"
                  onChange={(event) => updateDraft(index, { endRow: event.target.value })}
                />
              </label>
            </div>
            <p className="text-sm text-muted-foreground">
              Title rows, repeated headers, and rows outside this range are not imported. A fixed value is stored as a configured constant, not as a worksheet cell.
            </p>
            {fields.map((field) => (
              <div key={field} className="grid gap-2 text-sm sm:grid-cols-[12rem_10rem_1fr] sm:items-center">
                <span>{fieldLabel(field)}</span>
                <select
                  aria-label={`Mapping ${index + 1} ${fieldLabel(field)} source`}
                  className="rounded-md border border-input bg-background px-3 py-2"
                  value={draft.modes[field] || "unset"}
                  onChange={(event) => updateDraft(index, {
                    modes: { ...draft.modes, [field]: event.target.value as MappingDraft["modes"][string] },
                  })}
                >
                  <option value="unset">Not mapped</option>
                  <option value="column">Excel column</option>
                  <option value="fixed">Fixed value</option>
                </select>
                {draft.modes[field] === "fixed" ? (
                  <input
                    aria-label={`Mapping ${index + 1} ${fieldLabel(field)} fixed value`}
                    className="rounded-md border border-input bg-background px-3 py-2"
                    value={draft.constants[field] || ""}
                    onChange={(event) => updateDraft(index, {
                      constants: { ...draft.constants, [field]: event.target.value },
                    })}
                  />
                ) : (
                  <select
                    aria-label={`Mapping ${index + 1} ${fieldLabel(field)}`}
                    className="rounded-md border border-input bg-background px-3 py-2"
                    value={draft.columns[field] || ""}
                    disabled={draft.modes[field] !== "column"}
                    onChange={(event) => updateDraft(index, {
                      columns: { ...draft.columns, [field]: event.target.value },
                    })}
                  >
                    <option value="">Choose a column</option>
                    {headers.map((header) => (
                      <option key={header.column} value={header.column}>
                        {header.column} · {header.header}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            ))}
          </section>
        );
      })}

      {uploaded && (
        <div className="flex flex-wrap gap-2">
          <button type="button" className="rounded-md border border-input px-3 py-2 text-sm" disabled={!canEdit || busy} onClick={addMapping}>
            Add mapping
          </button>
          <button
            type="button"
            className="rounded-md border border-input px-3 py-2 text-sm"
            disabled={!canEdit || busy || facilityId === "all"}
            onClick={onPreview}
          >
            Preview import
          </button>
          <button
            type="button"
            className="rounded-md bg-primary px-3 py-2 text-sm text-primary-foreground"
            disabled={!canEdit || busy || facilityId === "all" || previews.length === 0}
            onClick={onCommit}
          >
            Confirm import
          </button>
        </div>
      )}

      {previews.map((preview, index) => (
        <section key={`preview-${preview.mapping_name || index}`} className="rounded-xl border border-border bg-card p-5 space-y-3">
          <h3 className="text-lg font-semibold">Preview {preview.mapping_name || index + 1}</h3>
          <p className="text-sm text-muted-foreground">
            Rows {preview.start_row} to {preview.end_row}. Periods: {preview.periods.join(", ") || "none"}.
            Review items: {preview.requires_review}. Accepted writes: {preview.accepted_writes}.
          </p>
          <p className="text-sm text-muted-foreground">
            Mapped: {preview.mapped_columns.map((item) => `${fieldLabel(item.field)} ${item.column}`).join(", ") || "none"}.
            Fixed values: {(preview.fixed_fields || []).map((item) => fieldLabel(item.field)).join(", ") || "none"}.
            Unmapped columns: {preview.unmapped_columns.join(", ") || "none"}.
          </p>
          <ul className="space-y-1 text-sm">
            {preview.issues.map((issue, issueIndex) => (
              <li key={`${issue.kind}-${issue.cell || issueIndex}`}>
                {issue.kind.replace(/_/g, " ")}
                {issue.cell ? ` (${sourceLabel(issue.cell)})` : ""}: {issue.message}
              </li>
            ))}
          </ul>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-border text-muted-foreground">
                  <th className="py-2 pr-3">Row</th>
                  <th className="py-2 pr-3">Field</th>
                  <th className="py-2 pr-3">Source</th>
                  <th className="py-2 pr-3">Original</th>
                  <th className="py-2 pr-3">Parsed</th>
                  <th className="py-2">State</th>
                </tr>
              </thead>
              <tbody>
                {preview.rows.slice(0, 40).flatMap((row) =>
                  Object.entries(row.fields).map(([field, cell]) => (
                    <tr key={`${preview.mapping_name}-${row.row_number}-${field}`} className="border-b border-border/60">
                      <td className="py-2 pr-3">{row.row_number}</td>
                      <td className="py-2 pr-3">{fieldLabel(field)}</td>
                      <td className="py-2 pr-3">{sourceLabel(cell.cell_ref, cell.origin)}</td>
                      <td className="py-2 pr-3">{shown(cell.original_text)}</td>
                      <td className="py-2 pr-3">{shown(cell.quantity)}</td>
                      <td className="py-2">{cell.state.replace(/_/g, " ")}</td>
                    </tr>
                  )),
                )}
              </tbody>
            </table>
          </div>
        </section>
      ))}

      <section className="rounded-xl border border-border bg-card p-5 space-y-3">
        <h3 className="text-lg font-semibold">Import history</h3>
        {history.length === 0 && <p className="text-sm text-muted-foreground">No committed imports for this view.</p>}
        <ul className="space-y-2 text-sm">
          {history.map((batch) => (
            <li key={batch.id} className="rounded-md border border-border px-3 py-2">
              {batch.status}: {batch.created_count} accepted, {batch.skipped_count} unchanged, {batch.revision_count} pending review.
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-xl border border-border bg-card p-5 space-y-3">
        <h3 className="text-lg font-semibold">Pending revisions</h3>
        {revisions.length === 0 && <p className="text-sm text-muted-foreground">No pending revisions.</p>}
        {revisions.map((revision) => (
          <article key={revision.id} className="rounded-md border border-border p-3 space-y-2 text-sm">
            <p>
              {revision.effect === "unlinked"
                ? "No accepted record is linked. Accepting adds a separate record and leaves existing quantities unchanged."
                : `Accepted value ${shown(revision.previous_quantity || revision.previous_text)} ${shown(revision.previous_unit)}.`}
              {" "}Proposed value {shown(revision.proposed_quantity || revision.proposed_text)} {shown(revision.proposed_unit)}.
            </p>
            <p className="text-muted-foreground">Status: {revision.status.replace(/_/g, " ")}</p>
            {canEdit && (
              <>
                <label className="block">
                  <span className="mb-1 block text-muted-foreground">Review reason</span>
                  <input
                    aria-label="Review reason"
                    className="w-full rounded-md border border-input bg-background px-3 py-2"
                    value={reasons[revision.id] || ""}
                    onChange={(event) => setReasons((current) => ({ ...current, [revision.id]: event.target.value }))}
                  />
                </label>
                <div className="flex gap-2">
                  <button type="button" className="rounded-md bg-primary px-3 py-2 text-primary-foreground" disabled={busy} onClick={() => review(revision.id, "accept")}>
                    Accept revision
                  </button>
                  <button type="button" className="rounded-md border border-input px-3 py-2" disabled={busy} onClick={() => review(revision.id, "reject")}>
                    Reject revision
                  </button>
                </div>
              </>
            )}
          </article>
        ))}
      </section>
    </div>
  );
}
