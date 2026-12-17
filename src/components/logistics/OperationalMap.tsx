import { useEffect, useRef, useState } from "react";
import type { LayerGroup, Map as LeafletMap } from "leaflet";

export type OperationalPin = { id: string; lat: number; lng: number; label: string; kind: "rider" | "pickup" | "drop" };

/** Positions supplied by operational records only; never generates a simulated route or rider. */
export function OperationalMap({ pins, label }: { pins: OperationalPin[]; label: string }) {
  const root = useRef<HTMLDivElement>(null);
  const map = useRef<LeafletMap | null>(null);
  const markers = useRef<LayerGroup | null>(null);
  const fitted = useRef(false);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    let resize: ResizeObserver | null = null;
    void Promise.all([import("leaflet"),import("leaflet/dist/leaflet.css")]).then(([L]) => {
      if (!active || !root.current) return;
      const m = L.map(root.current, { scrollWheelZoom: true, zoomControl: true, wheelPxPerZoomLevel: 120 });
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(m);
      markers.current = L.layerGroup().addTo(m);
      map.current = m;
      resize = new ResizeObserver(() => m.invalidateSize());
      resize.observe(root.current);
      setLoaded(true);
    }).catch(() => { if (active) setFailed(true); });
    return () => { active=false; resize?.disconnect(); map.current?.remove(); map.current=null; markers.current=null; fitted.current=false; };
  }, []);
  useEffect(() => {
    if (!loaded) return;
    void import("leaflet").then(L => {
      const m=map.current, group=markers.current;
      if (!m || !group) return;
      group.clearLayers();
      const valid = pins.filter(p => Number.isFinite(p.lat) && Number.isFinite(p.lng) && Math.abs(p.lat)<=90 && Math.abs(p.lng)<=180);
      for (const p of valid) {
        const tooltip=document.createElement("span"); tooltip.textContent=p.label;
        L.circleMarker([p.lat,p.lng], { radius:p.kind==="rider" ? 9 : 6, className:`operational-pin-${p.kind}` }).bindTooltip(tooltip).addTo(group);
      }
      if (valid.length && !fitted.current) {
        m.fitBounds(valid.map(p => [p.lat,p.lng] as [number,number]),{ padding:[30,30],maxZoom:15 }); fitted.current=true;
      }
    });
  }, [pins,loaded]);
  return <section aria-label={label} className="relative h-72 w-full min-w-0 overflow-hidden rounded-xl border border-border bg-secondary sm:h-96">
    <div ref={root} className="absolute inset-0 z-0" />
    {(failed || !pins.length) && <div className="absolute inset-0 z-10 grid place-items-center bg-secondary px-4 text-center text-sm text-muted-foreground">{failed ? "Map unavailable. Use the map links below." : "Waiting for a verified delivery location"}</div>}
  </section>;
}
