"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";
import type { Map as LeafletMap } from "leaflet";

export interface MapaIgreja {
  id: string;
  nome: string;
  local: string;
  latitude: number;
  longitude: number;
}

export const TILE_URL = "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";
export const TILE_ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
export const MARKER_STYLE = { radius: 8, color: "#12372B", weight: 2, fillColor: "#D9A441", fillOpacity: 0.95 };

// Mapa público com todas as igrejas aprovadas que têm coordenadas. O texto do popup
// vem de cadastros públicos, então é montado com nós de texto (nunca HTML).
export function IgrejasMapa({ igrejas, detailsLabel }: { igrejas: MapaIgreja[]; detailsLabel: string }) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let map: LeafletMap | null = null;
    let cancelled = false;
    import("leaflet").then((L) => {
      if (cancelled || !containerRef.current) return;
      map = L.map(containerRef.current, { scrollWheelZoom: false, worldCopyJump: true }).setView([-10, -55], 3);
      L.tileLayer(TILE_URL, { attribution: TILE_ATTRIBUTION, maxZoom: 18 }).addTo(map);

      const bounds = L.latLngBounds([]);
      for (const igreja of igrejas) {
        const popup = document.createElement("div");
        const title = document.createElement("strong");
        title.textContent = igreja.nome;
        const place = document.createElement("div");
        place.textContent = igreja.local;
        place.style.margin = "2px 0 6px";
        const link = document.createElement("a");
        link.href = `#igreja-${igreja.id}`;
        link.textContent = detailsLabel;
        popup.append(title, place, link);

        L.circleMarker([igreja.latitude, igreja.longitude], MARKER_STYLE).bindPopup(popup).addTo(map);
        bounds.extend([igreja.latitude, igreja.longitude]);
      }
      if (igrejas.length === 1) map.setView(bounds.getCenter(), 11);
      else if (igrejas.length > 1) map.fitBounds(bounds, { padding: [30, 30], maxZoom: 11 });
    });
    return () => {
      cancelled = true;
      map?.remove();
    };
  }, [igrejas, detailsLabel]);

  return (
    <div
      ref={containerRef}
      role="region"
      aria-label="Mapa das igrejas"
      className="relative z-0 h-[360px] w-full overflow-hidden rounded-3xl border border-[#E2E7DE] bg-[#EAE6D8] sm:h-[460px]"
    />
  );
}
