"use client";

import { useEffect, useRef, useState } from "react";
import type * as Leaflet from "leaflet";

type Point = { id: string; latitude: number; longitude: number; label: string; price: string };
type Props = {
  points: Point[];
  selectedId?: string;
  onSelect?: (id: string) => void;
  onPick?: (latitude: number, longitude: number) => void;
  errorMessage: string;
  label: string;
};

export function RealMap({ points, selectedId, onSelect, onPick, errorMessage, label }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<Leaflet.Map | null>(null);
  const layerRef = useRef<Leaflet.LayerGroup | null>(null);
  const library = useRef<typeof Leaflet | null>(null);
  const callbacks = useRef({ onSelect, onPick });
  useEffect(() => { callbacks.current = { onSelect, onPick }; }, [onSelect, onPick]);
  const initialPoints = useRef(points);
  const [ready, setReady] = useState(false);
  const [tileError, setTileError] = useState(false);

  useEffect(() => {
    let disposed = false;
    void import("leaflet").then((L) => {
      if (disposed || !container.current) return;
      library.current = L;
      const map = L.map(container.current, { scrollWheelZoom: false, zoomControl: true }).setView([34.5553, 69.2075], 12);
      mapRef.current = map;
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
      }).on("tileerror", () => setTileError(true)).addTo(map);
      layerRef.current = L.layerGroup().addTo(map);
      map.on("click", (event: Leaflet.LeafletMouseEvent) => callbacks.current.onPick?.(event.latlng.lat, event.latlng.lng));
      const initial = initialPoints.current;
      if (initial.length === 1) map.setView([initial[0].latitude, initial[0].longitude], 14);
      else if (initial.length > 1) map.fitBounds(L.latLngBounds(initial.map((point) => [point.latitude, point.longitude])), { padding: [35, 35], maxZoom: 14 });
      setReady(true);
      window.requestAnimationFrame(() => map.invalidateSize());
    }).catch(() => { if (!disposed) setTileError(true); });
    return () => { disposed = true; mapRef.current?.remove(); mapRef.current = null; layerRef.current = null; library.current = null; };
  }, []);

  useEffect(() => {
    const L = library.current, layer = layerRef.current;
    if (!ready || !L || !layer) return;
    layer.clearLayers();
    for (const point of points) {
      const content = document.createElement("span");
      content.className = `kp-map-price${point.id === selectedId ? " is-active" : ""}`;
      content.textContent = point.price;
      const icon = callbacks.current.onPick
        ? L.divIcon({ className: "kp-map-pick", iconSize: [18, 18], iconAnchor: [9, 9] })
        : L.divIcon({ className: "kp-map-marker", html: content, iconSize: [80, 32], iconAnchor: [40, 16] });
      L.marker([point.latitude, point.longitude], { icon, title: point.label, alt: point.label, keyboard: true })
        .on("click", () => callbacks.current.onSelect?.(point.id)).addTo(layer);
    }
  }, [points, selectedId, ready]);

  return <div className="relative h-full w-full">
    <div ref={container} className="kp-real-map" role="region" aria-label={label} />
    {tileError && <p role="status" className="absolute inset-x-2 top-2 z-[500] rounded-lg bg-white/95 px-3 py-2 text-xs font-semibold text-slate-700 shadow">{errorMessage}</p>}
  </div>;
}
