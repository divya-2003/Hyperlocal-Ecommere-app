import { useCallback, useEffect, useState, useMemo, useRef } from "react";
import { toast } from "sonner";
import { Bike, MapPin, RefreshCw, Timer, Truck, UserCheck, UserX, PackageSearch } from "lucide-react";
import { useAuth } from "@/lib/store";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { getLogisticsDashboardFn } from "@/lib/logistics.functions";
import { DRIVER_STATUS_LABEL, VEHICLE_LABEL, type LogisticsDashboard } from "@/lib/logistics/types";
import { OperationalMap } from "@/components/logistics/OperationalMap";
import { mapLink } from "@/lib/logistics/geo";

// Live rider positions, dispatch queue and today's delivery performance.
function Stat({ label, value, icon: Icon }: { label: string; value: string | number; icon: typeof Bike }) {
  return (
    <div className="rounded-xl border border-border bg-card p-3">
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Icon className="h-3.5 w-3.5" />
        {label}
      </p>
      <p className="mt-1 text-xl font-semibold">{value}</p>
    </div>
  );
}

export function LiveLogisticsPanel() {
  const { adminToken } = useAuth();
  const [from,setFrom]=useState("");
  const [to,setTo]=useState("");
  const [driver,setDriver]=useState("");
  const [status,setStatus]=useState("");
  const [area,setArea]=useState("");
  const request=useRef(0);
  const [data, setData] = useState<LogisticsDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncedAt, setSyncedAt] = useState<number | null>(null);

  const load = useCallback(async () => {
    if (!adminToken) return;
    const version=++request.current;
    try {
      const result=await getLogisticsDashboardFn({ data: { adminToken,from:from||undefined,to:to||undefined,driver:driver||undefined,status:status||undefined,area:area||undefined } });
      if(version!==request.current) return;
      setData(result);
      setSyncedAt(Date.now());
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not load the control tower");
    } finally {
      setLoading(false);
    }
  }, [adminToken,from,to,driver,status,area]);

  useEffect(() => {
    void load();
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, 10_000);
    return () => window.clearInterval(id);
  }, [load]);

  const pins=useMemo(()=> (data?.partners??[]).filter(p=>p.online&&p.location&&p.lastLocationAt&&Date.now()-Date.parse(p.lastLocationAt)<90_000&&(!driver||p.driverId===driver)).map(p=>({...p.location!,id:p.driverId,label:p.name,kind:"rider" as const})),[data,driver]);
  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-lg font-bold">Live logistics</h2>
          <p className="text-sm text-muted-foreground">
            {syncedAt ? `Updated ${new Date(syncedAt).toLocaleTimeString()}` : "Connecting…"}
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={() => void load()}>
          <RefreshCw className="mr-1 h-4 w-4" /> Refresh
        </Button>
      </header>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        <label className="text-xs">From (IST)<input aria-label="Delivery from date" type="date" value={from} onChange={e=>setFrom(e.target.value)} className="mt-1 w-full rounded-lg border border-border bg-card p-2" /></label>
        <label className="text-xs">To (IST)<input aria-label="Delivery to date" type="date" value={to} onChange={e=>setTo(e.target.value)} className="mt-1 w-full rounded-lg border border-border bg-card p-2" /></label>
        <select aria-label="Delivery partner" value={driver} onChange={e=>setDriver(e.target.value)} className="rounded-lg border border-border bg-card p-2 text-sm"><option value="">All delivery partners</option>{data?.partners.map(p=><option key={p.driverId} value={p.driverId}>{p.name}</option>)}</select>
        <select aria-label="Delivery status" value={status} onChange={e=>setStatus(e.target.value)} className="rounded-lg border border-border bg-card p-2 text-sm"><option value="">All statuses</option>{["placed","packed","out_for_delivery","delivered","cancelled"].map(s=><option key={s} value={s}>{s.replaceAll("_"," ")}</option>)}</select>
        <input aria-label="Delivery address area" placeholder="Delivery address area" value={area} onChange={e=>setArea(e.target.value)} className="rounded-lg border border-border bg-card p-2 text-sm" />
      </div>
      <p className="text-xs text-muted-foreground">Order counts use the selected creation dates in Indian time. Rider counts show current duty across all riders.</p>
      {loading && !data ? (
        <p className="text-sm text-muted-foreground">Loading live operations…</p>
      ) : !data ? (
        <p className="text-sm text-muted-foreground">No logistics data yet.</p>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat label="Online riders" value={data.onlineDrivers} icon={UserCheck} />
            <Stat label="Available riders" value={data.availableDrivers} icon={UserCheck} />
            <Stat label="On break" value={data.breakDrivers} icon={UserX} />
            <Stat label="Busy riders" value={data.busyDrivers} icon={Truck} />
            <Stat label="Offline riders" value={data.offlineDrivers} icon={UserX} />
            <Stat label="Waiting for driver" value={data.ordersWaitingForDriver} icon={PackageSearch} />
            <Stat label="In delivery" value={data.ordersInDelivery} icon={Bike} />
            <Stat label="Completed (selected period)" value={data.deliveredToday} icon={UserCheck} />
            <Stat label="Past promised window" value={data.delayedOrders} icon={Timer} />
            <Stat label="Cancelled (selected period)" value={data.cancelledOrders} icon={UserX} />
          </div>

          <OperationalMap pins={pins} label="Live rider monitoring map" />
          <section className="rounded-xl border border-border bg-card p-3">
            <h3 className="font-semibold">Delivery orders</h3><p className="mb-2 text-xs text-muted-foreground">Latest {data.orders.length} of {data.totalOrders} matching orders. Delays use recorded promises only.</p>
            <ul className="divide-y divide-border">{data.orders.map(o=><li key={o.id} className="flex items-center gap-2 py-2 text-sm"><div className="min-w-0 flex-1"><b>#{o.id.slice(-6)}</b><p className="truncate text-xs text-muted-foreground">{o.customer_name} · {o.address}</p></div><Badge variant="outline">{o.status.replaceAll("_"," ")}</Badge>{o.delayed&&<Badge variant="destructive">Delayed</Badge>}</li>)}</ul>
          </section>
          <section className="rounded-xl border border-border bg-card">
            <h2 className="border-b border-border px-3 py-2 text-sm font-semibold">Rider positions</h2>
            {data.partners.length === 0 ? (
              <p className="px-3 py-4 text-sm text-muted-foreground">
                No riders have come online yet. Partners appear here the moment they go on duty.
              </p>
            ) : (
              <ul className="divide-y divide-border">
                {data.partners.map((p) => (
                  <li key={p.driverId} className="flex flex-wrap items-center gap-2 px-3 py-2.5">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{p.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {VEHICLE_LABEL[p.vehicleType] ?? p.vehicleType} · {p.completedOrders} deliveries
                        {p.activeOrderId ? ` · on #${p.activeOrderId.slice(-6)}` : ""}
                      </p>
                    </div>
                    <Badge variant={p.online ? "secondary" : "outline"}>{DRIVER_STATUS_LABEL[p.status]}</Badge>
                    {p.location ? (
                      <a
                        href={mapLink(p.location)}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium"
                      >
                        <MapPin className="h-3.5 w-3.5" /> Map
                      </a>
                    ) : (
                      <span className="text-xs text-muted-foreground">No GPS</span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
