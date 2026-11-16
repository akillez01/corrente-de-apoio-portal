"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import {
  ACCEPT_ATTR,
  DOCUMENT_TIPO_LABEL,
  DOCUMENT_TIPOS,
  LIMITS_LABEL,
  formatBytes,
  suggestedTipo,
  validateFile,
  type DocumentoTipo,
} from "@/lib/domain/documentosAtendimento";
import type { SocialCaseDocument } from "@/lib/types/domain";

const ICON: Record<DocumentoTipo, string> = { relatorio: "📄", documento: "📁", foto: "🖼️", video: "🎬" };

type Progress = { index: number; total: number; nome: string; percent: number };

function putWithProgress(url: string, file: File, contentType: string, onProgress: (percent: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("Content-Type", contentType);
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100));
    };
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`HTTP ${xhr.status}`)));
    xhr.onerror = () => reject(new Error("rede"));
    xhr.send(file);
  });
}

async function postJson(url: string, body: unknown) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error ?? "Não foi possível enviar.");
  return data;
}

// Relatórios, documentos, fotos e vídeos do atendimento. Sigilosos: só a equipe do
// Serviço Social vê; a pessoa atendida não tem acesso.
export function DocumentosPanel({
  requestId,
  documentos,
  viewerUid,
  viewerIsAdmin,
}: {
  requestId: string;
  documentos: SocialCaseDocument[];
  viewerUid: string;
  viewerIsAdmin: boolean;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [tipo, setTipo] = useState<DocumentoTipo>("relatorio");
  const [descricao, setDescricao] = useState("");
  const [progress, setProgress] = useState<Progress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [filtro, setFiltro] = useState<DocumentoTipo | "todos">("todos");

  const base = `/api/servico-social/${requestId}/documentos`;

  function escolher(list: FileList | null) {
    const chosen = Array.from(list ?? []);
    setFiles(chosen);
    setError(null);
    setOk(null);
    if (chosen.length > 0) setTipo(suggestedTipo(chosen[0].name));
  }

  async function enviar(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setOk(null);
    const invalid = files.map((f) => validateFile(f.name, f.size)).find(Boolean);
    if (invalid) {
      setError(invalid);
      return;
    }

    let enviados = 0;
    try {
      for (const [index, file] of files.entries()) {
        setProgress({ index: index + 1, total: files.length, nome: file.name, percent: 0 });
        const prepared = await postJson(base, { action: "preparar", nome: file.name, size: file.size });
        try {
          await putWithProgress(prepared.uploadUrl, file, prepared.contentType, (percent) =>
            setProgress({ index: index + 1, total: files.length, nome: file.name, percent }),
          );
        } catch {
          throw new Error(`Falha ao enviar "${file.name}". Verifique a conexão e tente de novo.`);
        }
        await postJson(base, { action: "registrar", key: prepared.key, nome: file.name, tipo, descricao });
        enviados += 1;
      }
      setFiles([]);
      setDescricao("");
      if (inputRef.current) inputRef.current.value = "";
      setOk(enviados === 1 ? "Arquivo enviado." : `${enviados} arquivos enviados.`);
    } catch (err) {
      setError(
        (err instanceof Error ? err.message : "Não foi possível enviar.") +
          (enviados > 0 ? ` (${enviados} de ${files.length} já foram salvos.)` : ""),
      );
    } finally {
      setProgress(null);
      router.refresh();
    }
  }

  async function remover(docId: string) {
    setDeleting(docId);
    setError(null);
    try {
      const response = await fetch(`${base}/${docId}`, { method: "DELETE" });
      if (!response.ok) {
        setError((await response.json().catch(() => ({}))).error ?? "Não foi possível remover.");
        return;
      }
      setConfirmDelete(null);
      router.refresh();
    } catch {
      setError("Falha de conexão.");
    } finally {
      setDeleting(null);
    }
  }

  const visiveis = filtro === "todos" ? documentos : documentos.filter((d) => d.tipo === filtro);
  const busy = progress !== null;

  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-border bg-white p-4 sm:p-5">
      <div>
        <h2 className="font-serif text-xl font-semibold">Relatórios, documentos, fotos e vídeos</h2>
        <p className="mt-1 text-[12.5px] text-muted">
          🔒 Arquivos sigilosos do atendimento. Só a equipe do Serviço Social vê; a pessoa atendida não tem acesso.
        </p>
      </div>

      <form onSubmit={enviar} className="flex flex-col gap-3 rounded-xl border border-dashed border-border bg-bg p-3.5">
        <label className="text-[12.5px] font-semibold text-muted">
          Arquivos ({LIMITS_LABEL})
          <input
            ref={inputRef}
            type="file"
            multiple
            required
            accept={ACCEPT_ATTR}
            disabled={busy}
            onChange={(e) => escolher(e.target.files)}
            className="mt-1 block w-full rounded-lg border border-border bg-white px-3 py-2.5 text-[12.5px] font-normal text-ink"
          />
        </label>
        {files.length > 0 && (
          <ul className="flex flex-col gap-1 text-[12px] text-muted">
            {files.map((file) => (
              <li key={`${file.name}-${file.size}`} className="truncate">
                {file.name} · {formatBytes(file.size)}
              </li>
            ))}
          </ul>
        )}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[180px_1fr]">
          <label className="text-[12.5px] font-semibold text-muted">
            Tipo
            <select
              value={tipo}
              disabled={busy}
              onChange={(e) => setTipo(e.target.value as DocumentoTipo)}
              className="mt-1 block w-full rounded-lg border border-border bg-white px-3 py-2.5 text-[13px] font-normal text-ink"
            >
              {DOCUMENT_TIPOS.map((t) => (
                <option key={t} value={t}>
                  {DOCUMENT_TIPO_LABEL[t]}
                </option>
              ))}
            </select>
          </label>
          <label className="text-[12.5px] font-semibold text-muted">
            Descrição (opcional)
            <input
              type="text"
              maxLength={1000}
              value={descricao}
              disabled={busy}
              onChange={(e) => setDescricao(e.target.value)}
              placeholder="Ex.: relatório da visita domiciliar de 12/11"
              className="mt-1 block w-full rounded-lg border border-border bg-white px-3 py-2.5 text-[13px] font-normal text-ink"
            />
          </label>
        </div>

        {progress && (
          <div role="status" aria-live="polite" className="text-[12.5px] text-muted">
            Enviando {progress.total > 1 ? `${progress.index} de ${progress.total}: ` : ""}
            {progress.nome} — {progress.percent}%
            <div className="mt-1 h-2 overflow-hidden rounded-full bg-border">
              <div className="h-full bg-primary transition-[width]" style={{ width: `${progress.percent}%` }} />
            </div>
            <p className="mt-1">Não feche esta página até terminar.</p>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={busy || files.length === 0}
            className="rounded-[10px] bg-primary px-4 py-2.5 text-[13px] font-semibold text-white disabled:opacity-60"
          >
            {busy ? "Enviando…" : "Enviar arquivos"}
          </button>
          {error && <p role="alert" className="text-[13px] text-urgent">{error}</p>}
          {ok && <p role="status" className="text-[13px] text-primary">{ok}</p>}
        </div>
      </form>

      {documentos.length === 0 ? (
        <p className="text-[13px] text-muted">Nenhum arquivo anexado a este atendimento.</p>
      ) : (
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap gap-1.5 text-[12px]">
            {(["todos", ...DOCUMENT_TIPOS] as const).map((t) => {
              const count = t === "todos" ? documentos.length : documentos.filter((d) => d.tipo === t).length;
              if (t !== "todos" && count === 0) return null;
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => setFiltro(t)}
                  aria-pressed={filtro === t}
                  className={`rounded-full border px-3 py-1 ${filtro === t ? "border-primary bg-primary text-white" : "border-border bg-white"}`}
                >
                  {t === "todos" ? "Todos" : DOCUMENT_TIPO_LABEL[t]} ({count})
                </button>
              );
            })}
          </div>
          <ul className="flex flex-col divide-y divide-border rounded-xl border border-border">
            {visiveis.map((doc) => {
              const canDelete = viewerIsAdmin || doc.enviadoPorUid === viewerUid;
              return (
                <li key={doc.id} className="flex flex-col gap-2 p-3 text-[13px] sm:flex-row sm:items-center">
                  <div className="min-w-0 flex-1">
                    <a
                      href={`${base}/${doc.id}`}
                      target="_blank"
                      rel="noreferrer"
                      className="block truncate font-semibold hover:text-primary hover:underline"
                    >
                      {ICON[doc.tipo]} {doc.nome}
                    </a>
                    {doc.descricao && <p className="mt-0.5 whitespace-pre-line text-[12.5px]">{doc.descricao}</p>}
                    <p className="mt-0.5 text-[11.5px] text-muted">
                      {DOCUMENT_TIPO_LABEL[doc.tipo]} · {formatBytes(doc.size)} · {doc.enviadoPor} ·{" "}
                      {new Date(doc.enviadoEm).toLocaleString("pt-BR")}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-2 text-[12px]">
                    <a href={`${base}/${doc.id}?baixar`} className="rounded-lg border border-border px-3 py-1.5 hover:border-primary">
                      Baixar
                    </a>
                    {canDelete &&
                      (confirmDelete === doc.id ? (
                        <>
                          <button
                            type="button"
                            disabled={deleting === doc.id}
                            onClick={() => remover(doc.id)}
                            className="rounded-lg border border-urgent bg-urgent px-3 py-1.5 font-semibold text-white disabled:opacity-60"
                          >
                            {deleting === doc.id ? "Removendo…" : "Confirmar"}
                          </button>
                          <button type="button" onClick={() => setConfirmDelete(null)} className="rounded-lg border border-border px-3 py-1.5">
                            Cancelar
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(doc.id)}
                          className="rounded-lg border border-border px-3 py-1.5 text-urgent hover:border-urgent"
                        >
                          Remover
                        </button>
                      ))}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
