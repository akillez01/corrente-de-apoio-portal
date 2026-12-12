"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useRef, useState } from "react";
import type { CircleMarker, Map as LeafletMap } from "leaflet";
import { MARKER_STYLE, TILE_ATTRIBUTION, TILE_URL } from "./IgrejasMapa";

const TEXT = {
  pt: {
    title: "Localização no mapa",
    hint: "Clique em “Buscar endereço” ou toque no mapa para marcar onde fica a igreja. Se não marcar, tentamos localizar pelo endereço.",
    search: "Buscar endereço",
    searching: "Buscando…",
    notFound: "Endereço não encontrado. Marque tocando no mapa.",
    marked: "Local marcado",
    clear: "Limpar",
  },
  en: {
    title: "Location on the map",
    hint: "Click “Find address” or tap the map to mark where the church is. If you don't, we'll try to locate it from the address.",
    search: "Find address",
    searching: "Searching…",
    notFound: "Address not found. Tap the map to mark it.",
    marked: "Location marked",
    clear: "Clear",
  },
} as const;

// Seletor do ponto no formulário de cadastro. Busca o endereço direto no Nominatim
// (pelo navegador de quem cadastra) e grava latitude/longitude em campos ocultos.
export function MapaPicker({
  locale,
  getAddress,
}: {
  locale: "pt" | "en";
  getAddress: () => string;
}) {
  const t = TEXT[locale] ?? TEXT.pt;
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const markerRef = useRef<CircleMarker | null>(null);
  const [coords, setCoords] = useState<[number, number] | null>(null);
  const [searching, setSearching] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    import("leaflet").then((L) => {
      if (cancelled || !containerRef.current) return;
      const map = L.map(containerRef.current, { scrollWheelZoom: false }).setView([-12, -55], 3);
      L.tileLayer(TILE_URL, { attribution: TILE_ATTRIBUTION, maxZoom: 18 }).addTo(map);
      map.on("click", (event) => {
        setCoords([event.latlng.lat, event.latlng.lng]);
        setMessage(null);
      });
      mapRef.current = map;
    });
    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    import("leaflet").then((L) => {
      markerRef.current?.remove();
      markerRef.current = coords ? L.circleMarker(coords, MARKER_STYLE).addTo(map) : null;
    });
  }, [coords]);

  async function search() {
    const query = getAddress();
    if (query.length < 3) return;
    setSearching(true);
    setMessage(null);
    try {
      const url = new URL("https://nominatim.openstreetmap.org/search");
      url.searchParams.set("q", query);
      url.searchParams.set("format", "jsonv2");
      url.searchParams.set("limit", "1");
      const response = await fetch(url, { headers: { "Accept-Language": locale === "en" ? "en" : "pt-BR" } });
      const [first] = (await response.json()) as Array<{ lat: string; lon: string }>;
      if (!first) {
        setMessage(t.notFound);
        return;
      }
      const point: [number, number] = [Number(first.lat), Number(first.lon)];
      setCoords(point);
      mapRef.current?.setView(point, 14);
    } catch {
      setMessage(t.notFound);
    } finally {
      setSearching(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <p className="text-[12.5px] font-semibold text-muted">{t.title}</p>
      <p className="-mt-1 text-xs text-muted">{t.hint}</p>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={search}
          disabled={searching}
          className="rounded-lg border border-border bg-bg px-3.5 py-2 text-[12.5px] font-semibold text-ink hover:bg-white disabled:opacity-60"
        >
          {searching ? t.searching : t.search}
        </button>
        {coords && (
          <>
            <span className="text-xs text-[#1F4E39]">
              {t.marked}: {coords[0].toFixed(5)}, {coords[1].toFixed(5)}
            </span>
            <button type="button" onClick={() => setCoords(null)} className="text-xs text-muted underline">
              {t.clear}
            </button>
          </>
        )}
        {message && <span className="text-xs text-urgent">{message}</span>}
      </div>
      <div ref={containerRef} className="relative z-0 h-[260px] w-full overflow-hidden rounded-xl border border-border bg-[#EAE6D8]" />
      <input type="hidden" name="latitude" value={coords ? String(coords[0]) : ""} />
      <input type="hidden" name="longitude" value={coords ? String(coords[1]) : ""} />
    </div>
  );
}
