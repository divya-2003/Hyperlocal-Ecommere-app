import { Link } from "@tanstack/react-router";
import { studioStockFn } from "@/lib/studio-stock.functions";
import { useStudioQuery } from "./StudioContext";
import { Card, Kpi, ErrorBox, Loading, PageHeader, btnOutline } from "./ui";
export function GroceryOverview({compact=false}:{compact?:boolean}){
 const q=useStudioQuery("grocery-overview",a=>studioStockFn({data:{...a,page:1,view:"movements"}}));
 const s=q.data?.summary as Record<string,number>|undefined;
 return <section className="space-y-4">{compact?<div><h2 className="text-lg font-bold">Grocery workspace</h2><p className="text-sm text-muted-foreground">Your furniture appointments and enquiries remain below.</p></div>:<PageHeader title="Grocery overview" sub="Orders, stock and replenishment from your business records."/>}
 <div className="flex flex-wrap gap-2"><Link to="/supplier/studio/orders" className={btnOutline}>Manage orders</Link><Link to="/supplier/studio/inventory" className={btnOutline}>Inventory</Link><Link to="/supplier/studio/stock" className={btnOutline}>Batches & expiry</Link><Link to="/supplier/studio/replenishment" className={btnOutline}>Replenishment</Link></div>
 {q.isLoading?<Loading/>:q.error?<ErrorBox message={q.error.message} onRetry={()=>q.refetch()}/>:<><div className="grid grid-cols-2 gap-3 md:grid-cols-4">{[["Total products","products"],["Active products","active"],["Low stock","low"],["Out of stock","out"],["Expiring batches · 7 days","expiring"],["Today's orders","today_orders"],["Pending orders","pending_orders"],["Accepted orders","accepted_orders"],["Completed orders","completed_orders"],["Pending purchases","pending_purchases"]].map(([label,key])=><Kpi key={key} label={label!} value={s?.[key!]??0}/>)}</div><Card title="Recent inventory activity">{!q.data?.movements.length?<p className="text-sm text-muted-foreground">No inventory updates yet.</p>:<ul className="divide-y divide-border">{q.data.movements.slice(0,5).map((m:any)=><li key={m.id} className="flex items-center justify-between gap-2 py-2 text-sm"><span className="min-w-0 truncate">{m.listing?.name} · {m.reason}</span><span className="shrink-0 tabular-nums">{m.change>0?"+":""}{m.change} → {m.qty_after}</span></li>)}</ul>}</Card></>}
 </section>;
}
