import Link from "next/link";
import { requireRole } from "@/lib/auth/session";
import { getCampaignsAwaitingPublication } from "@/lib/data/campaigns";
import { getPointsByStatus, getProjectsByStatus } from "@/lib/data/network";
import { getRequestSummaries } from "@/lib/data/requests";
import { getSocialCaseSummaries } from "@/lib/data/socialCases";
import { getVolunteers } from "@/lib/data/volunteers";

export const revalidate = 0;

// Visão geral da administração.
// Pergunta da tela: "o que está esperando a equipe agora?"
// Cada número vem das mesmas coleções que as telas de trabalho usam.

const DAY = 24 * 60 * 60 * 1000;

function daysSince(iso: string | undefined | null, now: number) {
  if (!iso) return null;
  const t = Date.parse(iso);
  return Number.isNaN(t) ? null : Math.max(0, Math.floor((now - t) / DAY));
}

function shortDate(iso: string | undefined | null) {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? "—"
    : d.toLocaleDateString("pt-BR", { day: "2-digit", month: "short", timeZone: "America/Sao_Paulo" }).replace(".", "");
}

function plural(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`;
}

const STATUS_LABEL: Record<string, string> = {
  submetido: "Novo",
  em_analise: "Em análise",
  em_alinhamento: "Em alinhamento",
};

const linkCls =
  "rounded-md text-[14px] font-medium text-[#2A6249] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2A6249]";

export default async function AdminOverviewPage() {
  await requireRole("admin");
  const now = Date.now();

  const [requests, socialCases, projects, points, campaigns, volunteers] = await Promise.all([
    getRequestSummaries({ statuses: ["submetido", "em_analise", "em_alinhamento"] }),
    getSocialCaseSummaries(),
    getProjectsByStatus("pendente"),
    getPointsByStatus("pendente"),
    getCampaignsAwaitingPublication(),
    getVolunteers(),
  ]);

  const toCurate = requests
    .filter((r) => r.status === "submetido" || r.status === "em_analise")
    .sort((a, b) => (a.criadoEm ?? "").localeCompare(b.criadoEm ?? ""));
  const aligning = requests.filter((r) => r.status === "em_alinhamento").length;
  const openCases = [...socialCases.values()].filter((c) => c.status === "aberto").length;
  const toModerate = [
    ...projects.map((p) => ({ id: p.id, kind: "Projeto", name: p.titulo, place: null as string | null, at: p.criadoEm })),
    ...points.map((p) => ({
      id: p.id,
      kind: "Igreja",
      name: p.nome,
      place: [p.municipio, p.estado].filter(Boolean).join(" · "),
      at: p.criadoEm,
    })),
  ].sort((a, b) => (a.at ?? "").localeCompare(b.at ?? ""));
  const newVolunteers = volunteers.filter((v) => {
    const d = daysSince(v.criadoEm, now);
    return d !== null && d <= 30;
  }).length;

  const oldest = toCurate[0];
  const oldestDays = daysSince(oldest?.criadoEm, now);
  const urgentWaiting = toCurate.filter((r) => r.urgente).length;

  const finding =
    toCurate.length === 0
      ? "Nenhum pedido esperando a curadoria."
      : [
          `${plural(toCurate.length, "pedido espera", "pedidos esperam")} a curadoria`,
          oldestDays === null ? null : oldestDays === 0 ? "o mais antigo chegou hoje" : `o mais antigo há ${plural(oldestDays, "dia", "dias")}`,
          urgentWaiting > 0 ? `${plural(urgentWaiting, "marcado como urgente", "marcados como urgentes")}` : null,
        ]
          .filter(Boolean)
          .join(", ") + ".";

  const queues = [
    { label: "Para a curadoria", value: toCurate.length, note: "novos e em análise", href: "/curadoria", action: "Analisar" },
    { label: "Em alinhamento", value: aligning, note: "aguardando retorno", href: "/curadoria?status=em_alinhamento", action: "Continuar" },
    { label: "Casos sociais abertos", value: openCases, note: "no serviço social", href: "/servico-social", action: "Abrir" },
    { label: "Para moderar", value: toModerate.length, note: "projetos e igrejas", href: "/admin/moderacao", action: "Moderar" },
    { label: "Campanhas para publicar", value: campaigns.length, note: "já aprovadas", href: "/admin/campanhas", action: "Publicar" },
  ];

  return (
    <div className="grid gap-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-[28px] font-semibold leading-tight text-[#173A2C]">Visão geral</h1>
          <p className="mt-1.5 text-[15px] text-[#3E5448]">{finding}</p>
        </div>
        <Link
          href="/curadoria"
          className="inline-flex h-10 items-center rounded-lg bg-[#2A6249] px-4 text-[14px] font-semibold text-white transition-colors hover:bg-[#1F4E39] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2A6249] focus-visible:ring-offset-2"
        >
          Abrir curadoria
        </Link>
      </header>

      {/* Filas da rede: o que precisa de alguém agora */}
      <section aria-label="Filas de trabalho" className="grid grid-cols-2 gap-px overflow-hidden rounded-xl bg-[#E3EAE4] xl:grid-cols-5">
        {queues.map((q) => (
          <div key={q.label} className="flex flex-col gap-1 bg-white px-5 py-4 last:col-span-2 xl:last:col-span-1">
            <span className="text-[14px] text-[#55695D]">{q.label}</span>
            <span className={`text-[28px] font-semibold tabular-nums leading-tight ${q.value > 0 ? "text-[#173A2C]" : "text-[#9AA89F]"}`}>
              {q.value}
            </span>
            <span className="text-[13px] text-[#6A7D71]">{q.note}</span>
            {q.value > 0 ? (
              <Link href={q.href} className={`mt-1 self-start ${linkCls}`}>
                {q.action} →
              </Link>
            ) : (
              <span className="mt-1 text-[14px] text-[#9AA89F]">Em dia</span>
            )}
          </div>
        ))}
      </section>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_384px]">
        {/* Bloco principal: pedidos esperando, do mais antigo ao mais novo */}
        <section aria-labelledby="fila-curadoria" className="min-w-0 rounded-xl bg-white">
          <div className="flex items-center justify-between gap-3 px-5 pb-2 pt-4">
            <h2 id="fila-curadoria" className="text-[16px] font-semibold text-[#173A2C]">
              Pedidos esperando a curadoria
            </h2>
            {toCurate.length > 0 && (
              <Link href="/curadoria" className={linkCls}>
                Ver todos ({toCurate.length})
              </Link>
            )}
          </div>
          {toCurate.length === 0 ? (
            <p className="px-5 pb-6 pt-2 text-[15px] text-[#55695D]">
              Nenhum pedido novo. Quando alguém pedir ajuda pelo site, o pedido aparece aqui.
            </p>
          ) : (
            <div className="overflow-x-auto">
            <table className="w-full text-left text-[14px]">
              <thead>
                <tr className="text-[13px] text-[#6A7D71]">
                  <th scope="col" className="px-5 py-2 font-normal">Pessoa e pedido</th>
                  <th scope="col" className="hidden px-3 py-2 font-normal md:table-cell">Categoria</th>
                  <th scope="col" className="hidden px-3 py-2 font-normal sm:table-cell">Situação</th>
                  <th scope="col" className="px-5 py-2 text-right font-normal">Esperando</th>
                </tr>
              </thead>
              <tbody>
                {toCurate.slice(0, 6).map((r) => {
                  const waited = daysSince(r.criadoEm, now);
                  return (
                    <tr key={r.id} className="border-t border-[#EDF1EE] transition-colors hover:bg-[#F6F9F6]">
                      <td className="px-5 py-3">
                        <Link
                          href={`/curadoria/${r.id}`}
                          className="block rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2A6249]"
                        >
                          <span className="block font-medium text-[#173A2C]">{r.requerenteNome || "Sem nome"}</span>
                          <span className="block max-w-[360px] truncate text-[13px] text-[#55695D]">{r.titulo || "Pedido sem título"}</span>
                          <span className="mt-1 block text-[13px] text-[#334A3E] sm:hidden">
                            {STATUS_LABEL[r.status] ?? r.status}
                            {r.urgente ? " · Urgente" : ""}
                          </span>
                        </Link>
                      </td>
                      <td className="hidden px-3 py-3 text-[#334A3E] md:table-cell">{r.categoria || "—"}</td>
                      <td className="hidden px-3 py-3 sm:table-cell">
                        <span className="inline-flex flex-wrap items-center gap-1.5">
                          <span className="rounded-md bg-[#E7EEE8] px-2 py-0.5 text-[13px] text-[#173A2C]">
                            {STATUS_LABEL[r.status] ?? r.status}
                          </span>
                          {r.urgente && (
                            <span className="rounded-md bg-[#F7E3DA] px-2 py-0.5 text-[13px] font-medium text-[#8A3A1C]">Urgente</span>
                          )}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-right tabular-nums text-[#334A3E]">
                        {waited === null ? "—" : waited === 0 ? "hoje" : plural(waited, "dia", "dias")}
                        <span className="block text-[13px] text-[#6A7D71]">desde {shortDate(r.criadoEm)}</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            </div>
          )}
        </section>

        {/* Lateral: moderação, campanhas e voluntários */}
        <div className="grid content-start gap-6">
          <section aria-labelledby="fila-moderacao" className="rounded-xl bg-white">
            <div className="flex items-center justify-between gap-3 px-5 pb-1 pt-4">
              <h2 id="fila-moderacao" className="text-[16px] font-semibold text-[#173A2C]">
                Para moderar
              </h2>
              {toModerate.length > 0 && (
                <Link href="/admin/moderacao" className={linkCls}>
                  Ver todos
                </Link>
              )}
            </div>
            {toModerate.length === 0 ? (
              <p className="px-5 pb-5 pt-1 text-[14px] text-[#55695D]">Nenhum projeto ou igreja esperando.</p>
            ) : (
              <ul className="pb-2">
                {toModerate.slice(0, 5).map((item) => (
                  <li key={`${item.kind}-${item.id}`} className="flex items-center justify-between gap-3 border-t border-[#EDF1EE] px-5 py-2.5 first:border-t-0">
                    <span className="min-w-0">
                      <span className="block truncate text-[14px] font-medium text-[#173A2C]">{item.name}</span>
                      <span className="block truncate text-[13px] text-[#6A7D71]">
                        {item.kind}
                        {item.place ? ` · ${item.place}` : ""}
                      </span>
                    </span>
                    <span className="shrink-0 text-[13px] tabular-nums text-[#55695D]">{shortDate(item.at)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="fila-campanhas" className="rounded-xl bg-white px-5 py-4">
            <h2 id="fila-campanhas" className="text-[16px] font-semibold text-[#173A2C]">
              Campanhas para publicar
            </h2>
            {campaigns.length === 0 ? (
              <p className="mt-1 text-[14px] text-[#55695D]">Nenhuma campanha aprovada esperando publicação.</p>
            ) : (
              <ul className="mt-2 grid gap-2">
                {campaigns.slice(0, 3).map((c) => (
                  <li key={c.id} className="flex items-center justify-between gap-3 text-[14px]">
                    <span className="truncate text-[#173A2C]">{c.titulo}</span>
                    <span className="shrink-0 tabular-nums text-[#55695D]">
                      R$ {c.meta.toLocaleString("pt-BR")}
                    </span>
                  </li>
                ))}
                <li>
                  <Link href="/admin/campanhas" className={linkCls}>
                    Publicar →
                  </Link>
                </li>
              </ul>
            )}
          </section>

          <section aria-labelledby="voluntarios-novos" className="rounded-xl bg-white px-5 py-4">
            <h2 id="voluntarios-novos" className="text-[16px] font-semibold text-[#173A2C]">
              Voluntários
            </h2>
            <p className="mt-1 text-[14px] text-[#334A3E]">
              <span className="text-[22px] font-semibold tabular-nums text-[#173A2C]">{newVolunteers}</span>{" "}
              {newVolunteers === 1 ? "inscrição" : "inscrições"} nos últimos 30 dias, de {volunteers.length} no total.
            </p>
            <Link href="/voluntarios" className={`mt-2 inline-block ${linkCls}`}>
              Ver diretório →
            </Link>
          </section>
        </div>
      </div>
    </div>
  );
}
