import {createFileRoute} from "@tanstack/react-router";
import {useState} from "react";
import {useMutation,useQueryClient} from "@tanstack/react-query";
import {useServerFn} from "@tanstack/react-start";
import {toast} from "sonner";
import {useStudio,useStudioQuery,unwrap} from "@/components/studio/StudioContext";
import {listStudioOrdersFn,actStudioOrderFn} from "@/lib/studio-orders.functions";
import {STUDIO_ORDER_ACTIONS,type StudioOrderAction} from "@/lib/studio-orders";
import {PageHeader,Loading,ErrorBox,Empty,Pager,btnOutline,inputCls} from "@/components/studio/ui";
export const Route=createFileRoute("/supplier/studio/orders")({component:StudioOrders,head:()=>({meta:[{title:"Product orders — Kartogo Partner Studio"},{name:"description",content:"Accept and prepare your business product orders using the existing order workflow."},{name:"robots",content:"noindex"}]})});
function StudioOrders(){
  const {token,partnerId}=useStudio();const [page,setPage]=useState(1);const [status,setStatus]=useState("");const qc=useQueryClient();const act=useServerFn(actStudioOrderFn);
  const q=useStudioQuery("orders",a=>listStudioOrdersFn({data:{...a,page,status:status||undefined}}),[page,status],{refetchInterval:15000});
  const m=useMutation({mutationFn:({id,action}:{id:string;action:StudioOrderAction})=>unwrap(act({data:{token,partnerId,id,action}})),onSuccess:()=>{void qc.invalidateQueries({predicate:q=>String(q.queryKey[0]).startsWith("studio-")});toast.success("Order updated");},onError:e=>toast.error(e.message)});
  return <div><PageHeader title="Product orders" sub="Acceptance, preparation and completion. Existing appointment workflows stay separate."/><select aria-label="Product order status" className={inputCls} value={status} onChange={e=>{setStatus(e.target.value);setPage(1);}}><option value="">All product statuses</option>{Object.keys(STUDIO_ORDER_ACTIONS).map(s=><option key={s}>{s}</option>)}</select>
    {q.isLoading?<Loading/>:q.error?<ErrorBox message={q.error.message} onRetry={()=>q.refetch()}/>:!q.data?.orders.length?<Empty title="No product orders"/>:<ul className="mt-4 space-y-3">{q.data.orders.map((o:any)=><li key={o.id} className="rounded-xl border border-border bg-card p-4"><div className="flex items-center gap-2"><div className="min-w-0 flex-1"><h2 className="font-semibold">{o.booking_code} · {o.listing?.name??"Product"}</h2><p className="text-sm text-muted-foreground">{o.customer_name} · {o.details?.quantity??1} units</p></div><span className="text-xs">{o.status.replaceAll("_"," ")}</span></div><div className="mt-3 flex flex-wrap gap-2">{(STUDIO_ORDER_ACTIONS[o.status as keyof typeof STUDIO_ORDER_ACTIONS]??[]).map(action=><button key={action} className={btnOutline} disabled={m.isPending} onClick={()=>m.mutate({id:o.id,action})}>{action.toLowerCase()}</button>)}</div></li>)}</ul>}
    <Pager page={page} pages={Math.max(1,Math.ceil((q.data?.total??0)/20))} onPage={setPage}/>
  </div>;
}
