import { NextResponse } from "next/server";
import { getSessionUser, type SessionUser } from "@/lib/auth/session";
import { caseDocumentsCollection } from "@/lib/data/socialCases";
import { appendAuditLog } from "@/lib/audit";
import { deleteFile, isRemoteStorage, presignDownload, readFile } from "@/lib/storage/localStorage";
import { isInlineViewable } from "@/lib/domain/documentosAtendimento";
import type { SocialCaseDocument } from "@/lib/types/domain";

export const runtime = "nodejs";

function isTeam(user: SessionUser | null): user is SessionUser {
  return Boolean(user && (user.role === "assistente_social" || user.role === "admin"));
}

async function loadDocument(id: string, docId: string): Promise<SocialCaseDocument | null> {
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(id) || !/^[0-9a-f-]{36}$/.test(docId)) return null;
  const snapshot = await caseDocumentsCollection(id).doc(docId).get();
  return snapshot.exists ? ({ id: snapshot.id, ...snapshot.data() } as SocialCaseDocument) : null;
}

function contentDisposition(kind: "inline" | "attachment", name: string) {
  const ascii = name.replace(/[^\x20-\x7E]/g, "_").replace(/["\\]/g, "_").slice(0, 120) || "arquivo";
  return `${kind}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name.slice(0, 120))}`;
}

// Abre o arquivo: em produção redireciona para uma URL assinada de 5 minutos no R2
// (vídeos grandes não cabem na resposta de uma função da Vercel).
export async function GET(req: Request, { params }: { params: Promise<{ id: string; docId: string }> }) {
  const { id, docId } = await params;
  const user = await getSessionUser();
  if (!isTeam(user)) return NextResponse.json({ error: "Acesso negado." }, { status: 403 });
  const doc = await loadDocument(id, docId);
  if (!doc) return NextResponse.json({ error: "Arquivo não encontrado." }, { status: 404 });

  const download = new URL(req.url).searchParams.has("baixar");
  const disposition = contentDisposition(!download && isInlineViewable(doc.contentType) ? "inline" : "attachment", doc.nome);

  if (isRemoteStorage()) {
    const url = await presignDownload(doc.path, { contentType: doc.contentType, disposition });
    return new NextResponse(null, { status: 302, headers: { Location: url, "Cache-Control": "private, no-store" } });
  }
  const buffer = await readFile(doc.path);
  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      "Content-Type": doc.contentType,
      "Content-Disposition": disposition,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

// Quem enviou (ou um admin) pode remover. O registro sai do log de auditoria só como evento.
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string; docId: string }> }) {
  const { id, docId } = await params;
  const user = await getSessionUser();
  if (!isTeam(user)) return NextResponse.json({ error: "Acesso negado." }, { status: 403 });
  const doc = await loadDocument(id, docId);
  if (!doc) return NextResponse.json({ error: "Arquivo não encontrado." }, { status: 404 });
  if (user.role !== "admin" && doc.enviadoPorUid !== user.uid) {
    return NextResponse.json({ error: "Só quem enviou o arquivo ou um administrador pode removê-lo." }, { status: 403 });
  }

  await caseDocumentsCollection(id).doc(docId).delete();
  await deleteFile(doc.path);
  await appendAuditLog({
    tipo: "servico_social_documento_removido",
    ator: user.nome ?? user.email ?? user.uid,
    alvo: id,
    detalhes: { documento: docId, tipo: doc.tipo },
  });
  return NextResponse.json({ ok: true });
}
