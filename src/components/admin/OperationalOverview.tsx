import {useQuery} from "@tanstack/react-query";
import {useState} from "react";
import {useAuth} from "@/lib/store";
import {adminOperationalSummaryFn} from "@/lib/admin-operations.functions";
import type {OperationalPeriod} from "@/lib/operational-period";
import {Button} from "@/components/ui/button";
export function OperationalOverview(){
  const {adminToken}=useAuth();const [period,setPeriod]=useState<OperationalPeriod>("today");
  const q=useQuery({queryKey:["admin-operational-overview",adminToken,period],queryFn:()=>adminOperationalSummaryFn({data:{token:adminToken!,period}}),enabled:!!adminToken,refetchInterval:60000,refetchIntervalInBackground:false});
  const s=q.data;
  const stats=s?[["Orders created",s.orders.total_orders],["Completed (created in period)",s.orders.completed_orders],["Pending (created in period)",s.orders.pending_orders],["Cancelled (created in period)",s.orders.cancelled_orders],["Registered customers · all time",s.customers],["Active marketplace businesses · now",s.active_marketplace_partners],["Active partner markets · now",s.active_markets],["Active catalogue products · now",s.active_catalog_products],["Active marketplace products · now",s.active_marketplace_products],["Available food items · now",s.available_food_items],["Active bookings · now",s.active_bookings],["Online delivery partners · now",s.online_riders],["Active deliveries · now",s.active_deliveries],["Low-stock catalogue products · now",s.low_stock_catalog],["Out-of-stock catalogue products · now",s.out_of_stock_catalog],["Pending applications · now",s.pending_applications]]:[];
  return <section className="space-y-3 rounded-2xl border border-border bg-card p-4"><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-display text-xl font-bold">Operational overview</h2><div className="flex flex-wrap gap-1">{([["today","Today"],["week","This week"],["month","This month"],["all","All time"]] as const).map(([key,label])=><Button key={key} variant={period===key?"default":"outline"} size="sm" onClick={()=>setPeriod(key)}>{label}</Button>)}</div></div>
  <p className="text-xs text-muted-foreground">Indian calendar dates; weeks start Monday. Order totals include grocery, food, rides, marketplace and permitted unlinked print jobs. Current business and inventory counts remain separate by source.</p>
  {q.isPending?<p>Loading operational totals…</p>:q.error?<div role="alert" className="text-sm text-destructive">{q.error.message}<Button variant="outline" size="sm" onClick={()=>q.refetch()}>Retry operational totals</Button></div>:<><dl className="grid grid-cols-2 gap-3 md:grid-cols-4">{stats.map(([label,value])=><div key={label} className="rounded-xl border border-border p-3"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-1 text-xl font-bold">{value}</dd></div>)}</dl><h3 className="text-sm font-semibold">Order sources — selected period</h3><div className="flex flex-wrap gap-3">{s?.order_types.map(t=><p key={t.order_type} className="text-xs">{t.order_type}: {t.total} total · {t.completed} completed · {t.cancelled} cancelled</p>)}</div></>}
  </section>;
}
