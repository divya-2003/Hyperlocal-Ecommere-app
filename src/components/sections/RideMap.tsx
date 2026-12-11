import { useEffect, useRef, useState } from "react";
import type { Map as LeafletMap, LayerGroup } from "leaflet";
import { MapPin } from "lucide-react";
type Point = { lat: number; lng: number; label: string };
/** Real map tiles and chosen pins only: no imaginary drivers or road-route geometry. */
export function RideMap({ pickup, drop }: { pickup: Point | null; drop: Point | null }) {
  const root = useRef<HTMLDivElement>(null); const map = useRef<LeafletMap | null>(null); const pins = useRef<LayerGroup | null>(null); const [loaded, setLoaded] = useState(false); const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    void Promise.all([import("leaflet"), import("leaflet/dist/leaflet.css")]).then(([L]) => {
      if (!active || !root.current) return;
      const m = L.map(root.current, { scrollWheelZoom: false, zoomControl: true }).setView([15.5057, 80.0499], 13);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>', maxZoom: 19 }).addTo(m);
      pins.current = L.layerGroup().addTo(m); map.current = m; setLoaded(true);
      const observer = new ResizeObserver(() => m.invalidateSize()); observer.observe(root.current);
      (m as LeafletMap & { resizeObserver?: ResizeObserver }).resizeObserver = observer;
    }).catch(() => setError(true));
    return () => { active = false; const m = map.current as (LeafletMap & { resizeObserver?: ResizeObserver }) | null; m?.resizeObserver?.disconnect(); m?.remove(); map.current = null; pins.current = null; };
  }, []);
  useEffect(() => {
    if (!loaded || !map.current || !pins.current) return;
    void import("leaflet").then(L => {
      const m = map.current; const group = pins.current; if (!m || !group) return; group.clearLayers();
      for (const [point, kind] of [[pickup, "pickup"], [drop, "drop"]] as const) { if (!point) continue; L.marker([point.lat, point.lng], { icon: L.divIcon({ className: "ride-map-marker", html: `<span class="ride-pin ride-pin-${kind}"></span>`, iconSize: [22, 22], iconAnchor: [11, 11] }) }).bindTooltip(kind === "pickup" ? "Pickup" : "Destination").addTo(group); }
      if (pickup && drop) m.fitBounds([[pickup.lat, pickup.lng], [drop.lat, drop.lng]], { padding: [45, 45], maxZoom: 15 }); else if (pickup || drop) { const p = pickup ?? drop; if (p) m.setView([p.lat, p.lng], 14); }
    });
  }, [pickup, drop, loaded]);
  return <div className="relative h-72 w-full min-w-0 max-w-full overflow-hidden bg-secondary sm:h-96 lg:h-[440px]" aria-label="Ride pickup and destination map"><div ref={root} className="absolute inset-0 z-0" />{!loaded && <div className="absolute inset-0 grid place-items-center text-sm text-muted-foreground"><span className="flex items-center gap-2"><MapPin className="h-5 w-5" />{error ? "Map couldn't be loaded" : "Loading map…"}</span></div>}</div>;
}
