import Link from "next/link";
import { requireRole } from "@/lib/auth/session";
import { getPointsByStatus, getProjectsByStatus } from "@/lib/data/network";
import { getVolunteerDirectoryEntries } from "@/lib/data/volunteers";
import { AREA_LABELS } from "@/lib/domain/voluntariado";
import { ModerationActions } from "@/components/admin/ModerationActions";
import type { ModerationStatus } from "@/lib/types/domain";

export const revalidate = 0;

const TABS: Array<[ModerationStatus, string]> = [
  ["pendente", "Aguardando"],
  ["aprovado", "Publicados"],
  ["reprovado", "Reprovados"],
];

export default async function ModeracaoPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  await requireRole("editor_conteudo", "admin");
  const { status: statusParam } = await searchParams;
  const status = (TABS.find(([value]) => value === statusParam)?.[0] ?? "pendente") as ModerationStatus;
  const [projects, points, volunteers] = await Promise.all([
    getProjectsByStatus(status),
    getPointsByStatus(status),
    getVolunteerDirectoryEntries(status),
  ]);

  return (
    <div>
      <h1 className="mb-1 font-serif text-2xl font-semibold">Projetos, igrejas e voluntários</h1>
      <p className="mb-4 text-[13px] text-muted">
        Cadastros enviados em Projetar e Integração (igrejas e perfis públicos de voluntários) só
        aparecem no portal depois de aprovados aqui. Contatos privados (e-mail e telefone do
        responsável ou do voluntário) nunca são publicados.
      </p>
      <div className="mb-5 flex gap-2">
        {TABS.map(([value, label]) => (
          <Link
            key={value}
            href={`/admin/moderacao?status=${value}`}
            className={
              value === status
                ? "rounded-lg bg-primary px-3 py-1.5 text-[12.5px] font-semibold text-white"
                : "rounded-lg border border-border px-3 py-1.5 text-[12.5px] font-semibold text-muted hover:bg-bg"
            }
          >
            {label}
          </Link>
        ))}
      </div>

      <h2 className="mb-3 font-serif text-xl font-semibold">Projetos ({projects.length})</h2>
      <div className="mb-8 flex flex-col gap-3">
        {projects.length === 0 && <p className="text-[13px] text-muted">Nenhum projeto nesta situação.</p>}
        {projects.map((project) => (
          <article key={project.id} className="rounded-2xl border border-border bg-white p-4 text-[13px]">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="font-serif text-lg font-semibold">{project.titulo}</h3>
                <p className="text-xs text-muted">
                  {project.local} · enviado em {new Date(project.criadoEm).toLocaleDateString("pt-BR")}
                  {project.moderadoPor ? ` · moderado por ${project.moderadoPor}` : ""}
                </p>
              </div>
              <ModerationActions tipo="projeto" id={project.id} status={status} />
            </div>
            <p className="mt-2 font-semibold">{project.resumo}</p>
            <p className="mt-1 whitespace-pre-line text-muted">{project.descricao}</p>
            <p className="mt-2">Apoio: {project.apoiosNecessarios.join(", ")}</p>
            <p className="mt-2 border-t border-border pt-2 text-xs text-muted">
              Responsável: {project.responsavelNome} · {project.responsavelEmail}
              {project.responsavelTelefone ? ` · ${project.responsavelTelefone}` : ""}
              {project.linkExterno ? ` · ${project.linkExterno}` : ""}
              {status === "aprovado" && (
                <>
                  {" · "}
                  <Link href={`/pt/projetar/${project.slug}`} className="text-primary underline">
                    ver página pública
                  </Link>
                </>
              )}
            </p>
          </article>
        ))}
      </div>

      <h2 className="mb-3 font-serif text-xl font-semibold">Igrejas e pontos do Santo Daime ({points.length})</h2>
      <div className="flex flex-col gap-3">
        {points.length === 0 && <p className="text-[13px] text-muted">Nenhum ponto nesta situação.</p>}
        {points.map((point) => (
          <article key={point.id} className="rounded-2xl border border-border bg-white p-4 text-[13px]">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="font-serif text-lg font-semibold">{point.nome}</h3>
                <p className="text-xs text-muted">
                  {[point.municipio, point.estado, point.pais].filter(Boolean).join(" · ")} · enviado em{" "}
                  {new Date(point.criadoEm).toLocaleDateString("pt-BR")}
                </p>
              </div>
              <ModerationActions tipo="ponto" id={point.id} status={status} />
            </div>
            {point.fotoUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={point.fotoUrl} alt="" className="mt-2 h-32 w-48 rounded-lg object-cover" />
            )}
            <p className="mt-2">{point.localizacao}</p>
            <p className="mt-1">
              Mapa:{" "}
              {point.latitude != null && point.longitude != null ? (
                <a
                  href={`https://www.openstreetmap.org/?mlat=${point.latitude}&mlon=${point.longitude}#map=15/${point.latitude}/${point.longitude}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary underline"
                >
                  conferir localização
                </a>
              ) : (
                <span className="text-urgent">sem coordenadas (não aparece no mapa, só na lista)</span>
              )}
            </p>
            {point.dirigente && <p className="mt-1">Dirigente: {point.dirigente}</p>}
            {point.diasTrabalho && <p className="mt-1">Trabalhos: {point.diasTrabalho}</p>}
            <p className="mt-1">Acolhimento: {point.contatoAcolhimento}</p>
            {point.siteOuInstagram && <p className="mt-1">{point.siteOuInstagram}</p>}
            {point.historia && <p className="mt-1 whitespace-pre-line text-muted">{point.historia}</p>}
            <p className="mt-2 border-t border-border pt-2 text-xs text-muted">Cadastrado por: {point.cadastradoPorEmail}</p>
          </article>
        ))}
      </div>

      <h2 className="mb-3 mt-8 font-serif text-xl font-semibold">Perfis públicos de voluntários ({volunteers.length})</h2>
      <p className="mb-3 text-[13px] text-muted">
        Só aparecem aqui voluntários que marcaram, no cadastro, que querem estar no diretório público.
      </p>
      <div className="flex flex-col gap-3">
        {volunteers.length === 0 && <p className="text-[13px] text-muted">Nenhum perfil nesta situação.</p>}
        {volunteers.map((volunteer) => (
          <article key={volunteer.id} className="rounded-2xl border border-border bg-white p-4 text-[13px]">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="font-serif text-lg font-semibold">{volunteer.nome}</h3>
                <p className="text-xs text-muted">
                  {[volunteer.cidade, volunteer.estado, volunteer.pais].filter(Boolean).join(" · ")}
                  {volunteer.criadoEm ? ` · enviado em ${new Date(volunteer.criadoEm).toLocaleDateString("pt-BR")}` : ""}
                  {volunteer.moderadoPor ? ` · moderado por ${volunteer.moderadoPor}` : ""}
                </p>
              </div>
              <ModerationActions tipo="voluntario" id={volunteer.id} status={status} />
            </div>
            <p className="mt-2">Áreas: {volunteer.areasAtuacao.map((area) => AREA_LABELS[area]?.pt ?? area).join(", ")}</p>
            <p className="mt-1">Oferece: {volunteer.ofertas.join(", ")}</p>
            {volunteer.profissao && <p className="mt-1">Profissão: {volunteer.profissao}</p>}
            <p className="mt-1 whitespace-pre-line text-muted">{volunteer.habilidades}</p>
            <p className="mt-1">Contato público: {volunteer.contatoPublico ?? "nenhum (contato pela equipe)"}</p>
          </article>
        ))}
      </div>
    </div>
  );
}
