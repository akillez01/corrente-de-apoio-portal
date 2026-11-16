import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { getSessionUser, type SessionUser } from "@/lib/auth/session";
import { getRequestById } from "@/lib/data/requests";
import { caseDocumentsCollection } from "@/lib/data/socialCases";
import { appendAuditLog } from "@/lib/audit";
import { deleteFile, headFile, isRemoteStorage, presignUpload, saveFile } from "@/lib/storage/localStorage";
import { MAX_UPLOAD_BYTES } from "@/lib/storage/limits";
import {
  DOCUMENT_TIPOS,
  MAX_DOCUMENTS_PER_CASE,
  describeFile,
  validateFile,
  type DocumentoTipo,
} from "@/lib/domain/documentosAtendimento";

export const runtime = "nodejs";

const MAX_NOME = 200;
const MAX_DESCRICAO = 1_000;

function isTeam(user: SessionUser | null): user is SessionUser {
  return Boolean(user && (user.role === "assistente_social" || user.role === "admin"));
}

function keyPattern(requestId: string) {
  return new RegExp(`^atendimentos/${requestId}/([0-9a-f-]{36})\\.([a-z0-9]{1,5})$`);
}

// Envio em duas etapas, para aceitar vídeos grandes sem passar pela função da Vercel:
//   1. action "preparar": valida o arquivo e devolve uma URL assinada para o navegador
//      enviar direto ao R2 (em desenvolvimento, aponta para o PUT abaixo);
//   2. action "registrar": confere o arquivo salvo e cria o registro no prontuário.
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getSessionUser();
  if (!isTeam(user)) return NextResponse.json({ error: "Acesso negado." }, { status: 403 });
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(id) || !(await getRequestById(id))) {
    return NextResponse.json({ error: "Cadastro não encontrado." }, { status: 404 });
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Corpo JSON inválido." }, { status: 400 });
  }

  const nome = typeof body.nome === "string" ? body.nome.trim().slice(0, MAX_NOME) : "";
  if (!nome) return NextResponse.json({ error: "Nome do arquivo ausente." }, { status: 400 });

  if (body.action === "preparar") {
    const size = typeof body.size === "number" && Number.isInteger(body.size) ? body.size : -1;
    const invalid = validateFile(nome, size);
    if (invalid) return NextResponse.json({ error: invalid }, { status: 400 });
    const count = (await caseDocumentsCollection(id).count().get()).data().count;
    if (count >= MAX_DOCUMENTS_PER_CASE) {
      return NextResponse.json({ error: `Este atendimento já tem ${MAX_DOCUMENTS_PER_CASE} arquivos.` }, { status: 400 });
    }

    const info = describeFile(nome)!;
    const key = `atendimentos/${id}/${randomUUID()}.${info.ext}`;
    if (isRemoteStorage()) {
      const uploadUrl = await presignUpload(key, info.contentType, size);
      return NextResponse.json({ key, uploadUrl, contentType: info.contentType });
    }
    if (size > MAX_UPLOAD_BYTES) {
      return NextResponse.json({ error: "Sem o R2 configurado (desenvolvimento), o limite é 4 MB." }, { status: 400 });
    }
    const uploadUrl = `/api/servico-social/${id}/documentos?key=${encodeURIComponent(key)}`;
    return NextResponse.json({ key, uploadUrl, contentType: info.contentType });
  }

  if (body.action === "registrar") {
    const key = typeof body.key === "string" ? body.key : "";
    const match = keyPattern(id).exec(key);
    const info = describeFile(nome);
    if (!match || !info || info.ext !== match[2]) {
      return NextResponse.json({ error: "Arquivo inválido." }, { status: 400 });
    }
    const tipo = DOCUMENT_TIPOS.includes(body.tipo as DocumentoTipo) ? (body.tipo as DocumentoTipo) : null;
    if (!tipo) return NextResponse.json({ error: "Escolha o tipo do arquivo." }, { status: 400 });
    const descricao = typeof body.descricao === "string" ? body.descricao.trim() : "";
    if (descricao.length > MAX_DESCRICAO) {
      return NextResponse.json({ error: "Descrição longa demais." }, { status: 400 });
    }

    const stored = await headFile(key);
    if (!stored) return NextResponse.json({ error: "O arquivo não chegou ao armazenamento. Envie de novo." }, { status: 409 });
    if (validateFile(nome, stored.size)) {
      await deleteFile(key);
      return NextResponse.json({ error: "O arquivo enviado é maior que o permitido." }, { status: 400 });
    }

    const ator = user.nome ?? user.email ?? user.uid;
    const docId = match[1];
    try {
      await caseDocumentsCollection(id).doc(docId).create({
        nome,
        path: key,
        contentType: info.contentType,
        size: stored.size,
        tipo,
        descricao,
        enviadoPor: ator,
        enviadoPorUid: user.uid,
        enviadoEm: new Date().toISOString(),
      });
    } catch (error) {
      if ((error as { code?: number }).code === 6) {
        return NextResponse.json({ error: "Este arquivo já foi registrado." }, { status: 409 });
      }
      throw error;
    }
    // Conteúdo sigiloso: o log guarda só quem enviou, o tipo e o tamanho.
    await appendAuditLog({ tipo: "servico_social_documento_adicionado", ator, alvo: id, detalhes: { documento: docId, tipo, size: stored.size } });
    return NextResponse.json({ ok: true, id: docId });
  }

  return NextResponse.json({ error: "Ação inválida." }, { status: 400 });
}

// Só em desenvolvimento (sem R2): recebe o arquivo no lugar do bucket.
export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (isRemoteStorage()) return NextResponse.json({ error: "Use a URL assinada." }, { status: 405 });
  const { id } = await params;
  const user = await getSessionUser();
  if (!isTeam(user)) return NextResponse.json({ error: "Acesso negado." }, { status: 403 });
  const key = new URL(req.url).searchParams.get("key") ?? "";
  if (!keyPattern(id).test(key)) return NextResponse.json({ error: "Arquivo inválido." }, { status: 400 });
  const buffer = Buffer.from(await req.arrayBuffer());
  if (buffer.length === 0 || buffer.length > MAX_UPLOAD_BYTES) {
    return NextResponse.json({ error: "Tamanho inválido." }, { status: 400 });
  }
  await saveFile(key, buffer);
  return NextResponse.json({ ok: true });
}
