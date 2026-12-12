import "server-only";

// Geocodificação pelo Nominatim (OpenStreetMap), usada só quando quem cadastrou uma
// igreja não marcou o ponto no mapa. Política de uso: 1 requisição por vez, com
// User-Agent identificando o site. Falhas não bloqueiam o cadastro: o ponto fica sem
// coordenadas e a equipe pode conferir na moderação.
const NOMINATIM_URL = "https://nominatim.openstreetmap.org/search";
const USER_AGENT = "DaimeSolidariedade/1.0 (+https://www.daimesolidariedade.org)";

export async function geocodeAddress(query: string): Promise<{ latitude: number; longitude: number } | null> {
  const url = new URL(NOMINATIM_URL);
  url.searchParams.set("q", query);
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("limit", "1");
  try {
    const response = await fetch(url, {
      headers: { "User-Agent": USER_AGENT, "Accept-Language": "pt-BR,pt,en" },
      signal: AbortSignal.timeout(5_000),
      cache: "no-store",
    });
    if (!response.ok) return null;
    const results = (await response.json()) as Array<{ lat?: string; lon?: string }>;
    const first = results[0];
    const latitude = Number(first?.lat);
    const longitude = Number(first?.lon);
    return isValidCoordinate(latitude, longitude) ? { latitude, longitude } : null;
  } catch {
    return null;
  }
}

export function isValidCoordinate(latitude: number, longitude: number): boolean {
  return (
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    Math.abs(latitude) <= 90 &&
    Math.abs(longitude) <= 180 &&
    !(latitude === 0 && longitude === 0)
  );
}
