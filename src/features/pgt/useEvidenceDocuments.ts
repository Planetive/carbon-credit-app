import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  isStaleDraft, linkDocument, listDocumentLinks, listDocuments, retryDocumentScan, reviewDocument, unlinkDocument,
} from "./api";
import type { DocumentDecision, DocumentLink, DocumentTarget, PgtDocument } from "./documents";
import type { AssessmentDetail } from "./types";

export function useEvidenceDocuments({
  assessment, scope, enabled, onUpdated, onStale,
}: {
  assessment: AssessmentDetail | null;
  scope: string;
  enabled: boolean;
  onUpdated: (assessment: AssessmentDetail) => void;
  onStale: () => Promise<void>;
}) {
  const client = useQueryClient();
  const documentsKey = ["pgt-documents", scope, assessment?.counterparty_id] as const;
  const linksKey = ["pgt-document-links", scope, assessment?.id] as const;
  const documents = useQuery({
    queryKey: documentsKey,
    queryFn: ({ signal }) => listDocuments(assessment!.counterparty_id, signal),
    enabled: enabled && !!assessment,
    retry: false,
  });
  const links = useQuery({
    queryKey: linksKey,
    queryFn: ({ signal }) => listDocumentLinks(assessment!.id, signal),
    enabled: enabled && !!assessment,
    retry: false,
  });
  const locked = useRef(false);
  const [linkBusy, setLinkBusy] = useState(false);

  async function refreshDocuments() {
    await Promise.all([
      client.invalidateQueries({ queryKey: documentsKey, exact: true }),
      client.invalidateQueries({ queryKey: linksKey, exact: true }),
    ]);
  }

  async function rememberUpload(document: PgtDocument) {
    await client.cancelQueries({ queryKey: documentsKey, exact: true });
    client.setQueryData<PgtDocument[]>(documentsKey, (current) => current
      ? [document, ...current.filter((item) => item.id !== document.id)]
      : undefined);
    await refreshDocuments();
  }

  async function changeLink(target: DocumentTarget | DocumentLink, documentId?: string) {
    if (!assessment || locked.current) throw new Error("Wait for the current attachment change to finish.");
    locked.current = true;
    setLinkBusy(true);
    try {
      const removing = "linked_at" in target;
      const result = removing
        ? await unlinkDocument(assessment.id, target.id, assessment.lock_version)
        : await linkDocument(assessment.id, {
          ...target, document_id: documentId!, expected_lock_version: assessment.lock_version,
        });
      onUpdated(result.assessment);
      await client.cancelQueries({ queryKey: linksKey, exact: true });
      client.setQueryData<DocumentLink[]>(linksKey, (current) => {
        if (!current) return undefined;
        const remaining = current.filter((link) => link.id !== result.link.id);
        return removing ? remaining : [...remaining, result.link];
      });
      await client.invalidateQueries({ queryKey: linksKey, exact: true });
    } catch (error) {
      if (isStaleDraft(error)) {
        await Promise.all([onStale(), client.invalidateQueries({ queryKey: linksKey, exact: true })]);
        throw new Error("The assessment has changed. Check the current attachments and try again.");
      }
      throw error;
    } finally {
      locked.current = false;
      setLinkBusy(false);
    }
  }

  return {
    documents, links, linkBusy, rememberUpload,
    attach: (target: DocumentTarget, documentId: string) => changeLink(target, documentId),
    detach: (link: DocumentLink) => changeLink(link),
    async review(id: string, decision: DocumentDecision, note?: string) {
      await reviewDocument(id, decision, note);
      await refreshDocuments();
    },
    async scan(id: string) {
      await retryDocumentScan(id);
      await refreshDocuments();
    },
  };
}

export type EvidenceDocuments = ReturnType<typeof useEvidenceDocuments>;
