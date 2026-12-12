import "server-only";
import { getAdminDb } from "@/lib/firebase/admin";
import type { ModerationStatus, Role } from "@/lib/types/domain";

// Papéis da equipe que podem consultar o cadastro geral de voluntários.
export const VOLUNTEER_DIRECTORY_ROLES: Role[] = ["curador", "assistente_social", "admin"];

export interface VolunteerProfile {
  id: string;
  nome: string;
  email: string;
  telefone: string;
  formaContato: string | null;
  cidade: string;
  estado: string | null;
  pais: string;
  ofertas: string[];
  areasAtuacao: string[];
  profissao: string | null;
  formacao: string | null;
  habilidades: string;
  detalhesOferta: string | null;
  disponibilidade: string | null;
  modalidade: string | null;
  documentoNome: string | null;
  documentoPath: string | null;
  criadoEm: string;
}

// Normaliza inscrições novas (versao 2) e antigas (formulário anterior a out/2026).
function toProfile(id: string, data: FirebaseFirestore.DocumentData): VolunteerProfile {
  const legacy = data.versao !== 2;
  const endereco = data.endereco ?? {};
  return {
    id,
    nome: data.nomeCompleto ?? "",
    email: data.email ?? "",
    telefone: data.telefone ?? "",
    formaContato: data.formaContato ?? null,
    cidade: endereco.cidade ?? "",
    estado: endereco.estado ?? null,
    pais: endereco.pais ?? "",
    ofertas: data.ofertas ?? [],
    areasAtuacao: data.areasAtuacao ?? [],
    profissao: legacy ? (data.qualificacoes?.experienciaProfissional ?? null) : data.profissao,
    formacao: legacy ? (data.qualificacoes?.formacaoAcademica ?? null) : data.formacao,
    habilidades: data.habilidades ?? "",
    detalhesOferta: legacy ? (data.interesses ?? null) : data.detalhesOferta,
    disponibilidade: legacy
      ? ([data.disponibilidade?.disponibilidade, data.disponibilidade?.tempoCompromisso].filter(Boolean).join(" · ") || null)
      : data.disponibilidade,
    modalidade: data.modalidade ?? null,
    documentoNome: data.documento?.nome ?? null,
    documentoPath: data.documento?.path ?? null,
    criadoEm: data.criadoEm ?? "",
  };
}

export async function getVolunteers(): Promise<VolunteerProfile[]> {
  const snapshot = await getAdminDb().collection("volunteer_applications").get();
  return snapshot.docs
    .map((doc) => toProfile(doc.id, doc.data()))
    .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));
}

export async function getVolunteer(id: string): Promise<VolunteerProfile | null> {
  const doc = await getAdminDb().collection("volunteer_applications").doc(id).get();
  return doc.exists ? toProfile(doc.id, doc.data() ?? {}) : null;
}

// Perfil exibido na aba Integração. Só existe para quem marcou, no cadastro, que quer
// aparecer no diretório público, e só depois da aprovação da equipe. Nunca inclui
// e-mail, telefone, data de nascimento nem documentos: o único contato é o que a
// própria pessoa escreveu em "contato público".
export interface PublicVolunteerProfile {
  id: string;
  nome: string;
  cidade: string;
  estado: string | null;
  pais: string;
  areasAtuacao: string[];
  ofertas: string[];
  profissao: string | null;
  habilidades: string;
  modalidade: string | null;
  contatoPublico: string | null;
}

export interface VolunteerDirectoryEntry extends PublicVolunteerProfile {
  criadoEm: string;
  moderadoPor: string | null;
}

export const VOLUNTEERS_COLLECTION = "volunteer_applications";

function toPublicProfile(id: string, data: FirebaseFirestore.DocumentData): PublicVolunteerProfile {
  const endereco = data.endereco ?? {};
  return {
    id,
    nome: data.nomeCompleto ?? "",
    cidade: endereco.cidade ?? "",
    estado: endereco.estado ?? null,
    pais: endereco.pais ?? "",
    areasAtuacao: data.areasAtuacao ?? [],
    ofertas: data.ofertas ?? [],
    profissao: data.profissao ?? null,
    habilidades: data.habilidades ?? "",
    modalidade: data.modalidade ?? null,
    contatoPublico: data.contatoPublico ?? null,
  };
}

async function getVolunteersByPublicStatus(status: ModerationStatus) {
  const snapshot = await getAdminDb()
    .collection(VOLUNTEERS_COLLECTION)
    .where("perfilPublicoStatus", "==", status)
    .select(
      "perfilPublicoStatus",
      "perfilPublico",
      "nomeCompleto",
      "endereco",
      "areasAtuacao",
      "ofertas",
      "profissao",
      "habilidades",
      "modalidade",
      "contatoPublico",
      "criadoEm",
      "perfilPublicoModeradoPor",
    )
    .get();
  return snapshot.docs.filter((doc) => doc.get("perfilPublico") === true);
}

export async function getPublicVolunteers(): Promise<PublicVolunteerProfile[]> {
  const docs = await getVolunteersByPublicStatus("aprovado");
  return docs
    .map((doc) => toPublicProfile(doc.id, doc.data()))
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}

// A moderação recebe apenas dados públicos do perfil e metadados de revisão.
export async function getVolunteerDirectoryEntries(status: ModerationStatus): Promise<VolunteerDirectoryEntry[]> {
  const docs = await getVolunteersByPublicStatus(status);
  return docs
    .map((doc) => ({
      ...toPublicProfile(doc.id, doc.data()),
      criadoEm: doc.get("criadoEm") ?? "",
      moderadoPor: doc.get("perfilPublicoModeradoPor") ?? null,
    }))
    .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));
}
