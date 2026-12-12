import { NextResponse } from "next/server";
import { appendAuditLog } from "@/lib/audit";
import { POINTS_COLLECTION } from "@/lib/data/network";
import { EMAIL_PATTERN, normalizeLink } from "@/lib/domain/rede";
import { getAdminDb } from "@/lib/firebase/admin";
import { geocodeAddress, isValidCoordinate } from "@/lib/geo/geocode";
import { sendSystemEmailNotification } from "@/lib/notifications/systemEmail";
import { MAX_UPLOAD_BYTES, MAX_UPLOAD_LABEL } from "@/lib/storage/limits";
import { PublicImageError, savePublicImage } from "@/lib/storage/publicImage";
import { verifyAppCheckRequest } from "@/lib/security/appCheck";

export const runtime = "nodejs";

function field(formData: FormData, key: string, max: number) {
  const raw = formData.get(key);
  const value = typeof raw === "string" ? raw.trim() : "";
  return value.length > max ? null : value;
}

function isFile(value: FormDataEntryValue | null): value is File {
  return typeof value === "object" && value !== null && "arrayBuffer" in value;
}

// Cadastro público de igreja / ponto do Santo Daime (aba Integração). Fica pendente
// até a moderação aprovar.
export async function POST(req: Request) {
  if (!(await verifyAppCheckRequest(req))) {
    return NextResponse.json({ error: "Validação de segurança inválida." }, { status: 401 });
  }

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json({ error: "Formulário inválido." }, { status: 400 });
  }
  if (field(formData, "website", 200)) return NextResponse.json({ ok: true });

  const nome = field(formData, "nome", 120);
  const localizacao = field(formData, "localizacao", 200);
  const municipio = field(formData, "municipio", 100);
  const estado = field(formData, "estado", 60);
  const pais = field(formData, "pais", 60);
  const contatoAcolhimento = field(formData, "contatoAcolhimento", 200);
  const dirigente = field(formData, "dirigente", 120);
  const diasTrabalho = field(formData, "diasTrabalho", 300);
  const historia = field(formData, "historia", 3000);
  const linkBruto = field(formData, "siteOuInstagram", 300);
  const siteOuInstagram = linkBruto ? normalizeLink(linkBruto) : null;
  const cadastradoPorEmail = field(formData, "cadastradoPorEmail", 160);

  if (
    !nome ||
    !localizacao ||
    !municipio ||
    estado === null ||
    !pais ||
    !contatoAcolhimento ||
    dirigente === null ||
    diasTrabalho === null ||
    historia === null ||
    (linkBruto && !siteOuInstagram) ||
    !cadastradoPorEmail ||
    !EMAIL_PATTERN.test(cadastradoPorEmail) ||
    formData.get("consentimento") !== "sim"
  ) {
    return NextResponse.json({ error: "Preencha todos os campos obrigatórios." }, { status: 400 });
  }

  // Coordenadas marcadas no mapa pelo próprio cadastrante; sem elas, tenta pelo endereço.
  const latInformada = Number(formData.get("latitude"));
  const lngInformada = Number(formData.get("longitude"));
  const coordenadas =
    formData.get("latitude") && isValidCoordinate(latInformada, lngInformada)
      ? { latitude: latInformada, longitude: lngInformada }
      : await geocodeAddress([localizacao, municipio, estado, pais].filter(Boolean).join(", "));

  let fotoUrl: string | null = null;
  const foto = formData.get("foto");
  if (isFile(foto) && foto.size > 0) {
    if (foto.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json({ error: `A foto deve ter até ${MAX_UPLOAD_LABEL}.` }, { status: 400 });
    }
    try {
      fotoUrl = await savePublicImage("pontos", foto);
    } catch (error) {
      if (error instanceof PublicImageError) return NextResponse.json({ error: error.message }, { status: 400 });
      throw error;
    }
  }

  const ref = getAdminDb().collection(POINTS_COLLECTION).doc();
  const now = new Date().toISOString();
  await ref.set({
    nome,
    localizacao,
    municipio,
    estado: estado || null,
    pais,
    contatoAcolhimento,
    siteOuInstagram,
    dirigente: dirigente || null,
    diasTrabalho: diasTrabalho || null,
    historia: historia || null,
    fotoUrl,
    latitude: coordenadas?.latitude ?? null,
    longitude: coordenadas?.longitude ?? null,
    cadastradoPorEmail,
    status: "pendente",
    criadoEm: now,
    atualizadoEm: now,
  });
  await appendAuditLog({ tipo: "ponto_cadastrado", ator: cadastradoPorEmail, alvo: ref.id });
  const notificationSent = await sendSystemEmailNotification({
    event: "nova igreja/ponto para moderação",
    recordId: ref.id,
    path: "/admin/moderacao",
  });
  return NextResponse.json({ ok: true, notificationSent });
}
