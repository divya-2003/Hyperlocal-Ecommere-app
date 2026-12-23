import {createServerFn} from "@tanstack/react-start";
import {z} from "zod";
const base=z.object({token:z.string().min(10).max(800)});
export const adminOperationalNoticesFn=createServerFn({method:"POST"}).inputValidator((d:unknown)=>base.extend({kind:z.string().max(40).optional(),unread:z.boolean().default(true),page:z.number().int().min(1).default(1)}).parse(d)).handler(async({data})=>{
  await (await import("./admin-session.server")).requireAdminPermission(data.token,"alerts");
  const {supabaseAdmin:d}=await import("@/integrations/supabase/client.server");
  let q=d.from("inventory_notifications").select("id,title,body,kind,read,created_at",{count:"exact"}).eq("audience","admin");
  if(data.kind) q=q.eq("kind",data.kind);if(data.unread) q=q.eq("read",false);
  const {data:rows,count,error}=await q.order("created_at",{ascending:false}).order("id",{ascending:false}).range((data.page-1)*25,data.page*25-1);
  if(error) throw new Error("Operational notices are unavailable");return {notices:rows??[],total:count??0};
});
export const markAdminOperationalNoticeFn=createServerFn({method:"POST"}).inputValidator((d:unknown)=>base.extend({id:z.string().uuid()}).parse(d)).handler(async({data})=>{
  await (await import("./admin-session.server")).requireAdminPermission(data.token,"alerts");const {supabaseAdmin:d}=await import("@/integrations/supabase/client.server");
  const {data:row,error}=await d.from("inventory_notifications").update({read:true}).eq("id",data.id).eq("audience","admin").select("id").maybeSingle();if(error||!row) throw new Error("Could not mark this notice read");return {ok:true};
});
export const adminOperationalAlertCountsFn=createServerFn({method:"POST"}).inputValidator((d:unknown)=>base.parse(d)).handler(async({data})=>{
  await (await import("./admin-session.server")).requireAdminPermission(data.token,"alerts");const {supabaseAdmin:d}=await import("@/integrations/supabase/client.server");
  const {data:counts,error}=await d.rpc("admin_operational_alert_counts");if(error) throw new Error("Current operational alerts are unavailable");return counts as unknown as {low_stock:number;out_of_stock:number;unassigned:number;delayed:number;pending_bookings:number;pending_applications:number;customer_restock:number;failures_24h:number};
});
