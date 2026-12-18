import { afterEach, describe, expect, it, vi } from "vitest";
import {
  downloadDocument,
  isStaleDraft,
  linkDocument,
  listDocumentLinks,
  listDocuments,
  PgtRequestError,
  retryDocumentScan,
  reviewDocument,
  unlinkDocument,
  uploadDocument,
} from "./api";
import {
  canDownloadDocument,
  canLinkDocument,
  canReviewDocument,
  documentDateError,
  documentVersions,
  linksForRequirement,
  type PgtDocument,
} from "./documents";
import { saveDocumentAttachment } from "./DocumentControls";

function doc(overrides: Partial<PgtDocument> = {}): PgtDocument {
  return {
    id: "doc-1",
    counterparty_id: "party",
    original_filename: "permit.pdf",
    media_type: "application/pdf",
    size_bytes: 12,
    sha256: "abc",
    category: "Permit",
    issue_date: null,
    expiry_date: null,
    period_start: null,
    period_end: null,
    uploaded_by: "uploader",
    uploaded_at: "2026-01-02T00:00:00Z",
    scan_status: "clean",
    review_status: "pending",
    validity: "not_confirmed",
    reviewed_by: null,
    reviewed_at: null,
    review_note: null,
    version: 1,
    supersedes_id: null,
    can_download: true,
    ...overrides,
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("PGT document rules", () => {
  it("allows linking unscanned pending files but blocks quarantine download and review", () => {
    const unscanned = doc({ scan_status: "unscanned", can_download: false });
    expect(canLinkDocument(unscanned)).toBe(true);
    expect(canDownloadDocument(unscanned)).toBe(false);
    expect(canReviewDocument(unscanned, true, "reviewer")).toBe(false);

    const clean = doc();
    expect(canDownloadDocument(clean)).toBe(true);
    expect(canReviewDocument(clean, true, "reviewer")).toBe(true);
    expect(canReviewDocument(clean, true, "uploader")).toBe(false);
    expect(canReviewDocument(clean, false, "reviewer")).toBe(false);
    expect(canLinkDocument(doc({ scan_status: "rejected" }))).toBe(false);
    expect(canLinkDocument(doc({ review_status: "superseded" }))).toBe(false);
  });

  it("pairs reporting periods and builds version chains", () => {
    expect(documentDateError({ period_start: "2024-01-01" })).toContain("both reporting period dates");
    expect(documentDateError({ period_start: "2024-02-01", period_end: "2024-01-01" })).toContain("on or after");
    expect(documentDateError({ issue_date: "2024-02-01", expiry_date: "2024-01-01" })).toContain("Expiry");
    expect(documentDateError({ period_start: "2024-01-01", period_end: "2024-12-31" })).toBe("");

    const v1 = doc({ id: "v1", version: 1 });
    const v2 = doc({ id: "v2", version: 2, supersedes_id: "v1" });
    const v3 = doc({ id: "v3", version: 3, supersedes_id: "v2" });
    expect(documentVersions(v2, [v1, v2, v3]).map((item) => item.id)).toEqual(["v3", "v2", "v1"]);
    expect(linksForRequirement([
      {
        id: "link",
        document_id: "doc-1",
        assessment_activity_id: "activity",
        mss_file_id: null,
        requirement_id: "req",
        linked_at: "2026-01-01T00:00:00Z",
        document: v1,
      },
    ], { assessment_activity_id: "activity", requirement_id: "req" })).toHaveLength(1);
  });
});

describe("PGT document API", () => {
  it("lists documents and links, and posts reviews and scan retries", async () => {
    const document = doc();
    const fetch = vi.fn(async (input: string, init?: RequestInit) => {
      const url = new URL(String(input), "https://example.test");
      if (url.pathname.endsWith("/documents") && (!init || !init.method || init.method === "GET")) {
        expect(url.searchParams.get("counterparty_id")).toBe("party");
        return Response.json([document]);
      }
      if (url.pathname.endsWith("/document-links") && (!init || !init.method || init.method === "GET")) {
        return Response.json([]);
      }
      if (url.pathname.endsWith("/review")) {
        expect(JSON.parse(String(init?.body))).toEqual({ decision: "reviewed", note: "ok" });
        return new Response(null, { status: 204 });
      }
      if (url.pathname.endsWith("/scan")) {
        expect(init?.method).toBe("POST");
        return new Response(null, { status: 204 });
      }
      throw new Error(url.pathname);
    });
    vi.stubGlobal("fetch", fetch);

    await expect(listDocuments("party")).resolves.toEqual([document]);
    await expect(listDocumentLinks("assessment")).resolves.toEqual([]);
    await reviewDocument("doc-1", "reviewed", "ok");
    await retryDocumentScan("doc-1");
  });

  it("uploads with progress, treats 200 as reuse, and uses lock versions for link changes", async () => {
    class FakeXhr {
      static last: FakeXhr;
      upload = { onprogress: null as null | ((event: ProgressEvent) => void) };
      status = 0;
      responseText = "";
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      onabort: (() => void) | null = null;
      onloadend: (() => void) | null = null;
      open = vi.fn();
      setRequestHeader = vi.fn();
      send = vi.fn(() => {
        FakeXhr.last = this;
        this.upload.onprogress?.({ lengthComputable: true, loaded: 50, total: 100 } as ProgressEvent);
        this.status = 200;
        this.responseText = JSON.stringify(doc({ id: "reused" }));
        this.onload?.();
        this.onloadend?.();
      });
      abort = vi.fn();
    }
    vi.stubGlobal("XMLHttpRequest", FakeXhr as unknown as typeof XMLHttpRequest);
    const progress = vi.fn();
    await expect(uploadDocument({
      file: new File(["bytes"], "permit.pdf", { type: "application/pdf" }),
      counterparty_id: "party",
      category: "Permit",
    }, progress)).resolves.toEqual({ document: doc({ id: "reused" }), reused: true });
    expect(progress).toHaveBeenCalledWith(50);
    expect(FakeXhr.last.open).toHaveBeenCalledWith("POST", expect.stringContaining("/api/v1/pgt-taxonomy/documents"));

    const assessment = {
      id: "assessment",
      counterparty_id: "party",
      financing_instance_id: "facility",
      reporting_year: 2024,
      period_start: "2024-01-01",
      period_end: "2024-12-31",
      methodology_version: "v1",
      currency: "PKR",
      amount_basis: "outstanding_financing",
      status: "draft",
      lock_version: 4,
      activities: [],
    };
    const link = {
      id: "link",
      document_id: "doc-1",
      assessment_activity_id: "activity",
      mss_file_id: null,
      requirement_id: "req",
      linked_at: "2026-01-01T00:00:00Z",
      document: doc(),
    };
    const fetch = vi.fn(async (input: string, init?: RequestInit) => {
      const url = new URL(String(input), "https://example.test");
      if (init?.method === "POST" && url.pathname.endsWith("/document-links")) {
        expect(JSON.parse(String(init.body))).toEqual({
          document_id: "doc-1",
          assessment_activity_id: "activity",
          requirement_id: "req",
          expected_lock_version: 3,
        });
        return Response.json({ assessment, link });
      }
      if (init?.method === "DELETE") {
        expect(url.searchParams.get("expected_lock_version")).toBe("4");
        return Response.json({ assessment, link });
      }
      if (url.pathname.endsWith("/download")) {
        return new Response(new Blob(["secret"]), {
          status: 200,
          headers: { "Content-Type": "application/pdf" },
        });
      }
      throw new Error(`${init?.method} ${url.pathname}`);
    });
    vi.stubGlobal("fetch", fetch);

    await expect(linkDocument("assessment", {
      document_id: "doc-1",
      assessment_activity_id: "activity",
      requirement_id: "req",
      expected_lock_version: 3,
    })).resolves.toEqual({ assessment, link });
    await expect(unlinkDocument("assessment", "link", 4)).resolves.toEqual({ assessment, link });

    const blob = await downloadDocument("doc-1");
    expect(await blob.text()).toBe("secret");
    expect(fetch.mock.calls[fetch.mock.calls.length - 1][1]).toMatchObject({ cache: "no-store", redirect: "error" });
  });

  it("forces authenticated downloads to an attachment without preview navigation", () => {
    const createObjectURL = vi.fn(() => "blob:local");
    const revokeObjectURL = vi.fn();
    const click = vi.fn();
    const remove = vi.fn();
    const append = vi.fn();
    const anchor = { href: "", download: "", click, remove };
    const documentStub = {
      createElement: vi.fn(() => anchor),
      body: { append },
    };
    vi.stubGlobal("URL", { createObjectURL, revokeObjectURL });
    vi.stubGlobal("document", documentStub);
    vi.stubGlobal("window", {
      document: documentStub,
      setTimeout: vi.fn((callback: () => void) => {
        callback();
        return 0;
      }),
    });

    saveDocumentAttachment(new Blob(["bytes"], { type: "application/pdf" }), "folder/permit.pdf");
    expect(createObjectURL).toHaveBeenCalledWith(expect.objectContaining({ type: "application/octet-stream" }));
    expect(anchor.download).toBe("folder_permit.pdf");
    expect(click).toHaveBeenCalled();
    expect(append).toHaveBeenCalled();
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:local");
  });

  it("surfaces stale link conflicts through the shared lock helper", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("changed", { status: 409 })));
    await expect(linkDocument("assessment", {
      document_id: "doc-1",
      assessment_activity_id: "activity",
      requirement_id: "req",
      expected_lock_version: 1,
    })).rejects.toSatisfy((error: unknown) => isStaleDraft(error) && error instanceof PgtRequestError);
  });
});
