import {createServerFn} from "@tanstack/react-start";
import {z} from "zod";
const token=z.string().min(10).max(800);
export type OperationalSummary={orders:{total_orders:number;completed_orders:number;pending_orders:number;cancelled_orders:number};order_types:{order_type:string;total:number;completed:number;cancelled:number}[];customers:number;active_marketplace_partners:number;active_markets:number;active_catalog_products:number;active_marketplace_products:number;available_food_items:number;active_bookings:number;online_riders:number;active_deliveries:number;low_stock_catalog:number;out_of_stock_catalog:number;pending_applications:number};
export const adminOperationalSummaryFn=createServerFn({method:"POST"}).inputValidator((d:unknown)=>z.object({token,period:z.enum(["today","week","month","all"])}).parse(d)).handler(async({data})=>{
  const {requireAdminPermission,resolveAccess}=await import("./admin-session.server");
  await requireAdminPermission(data.token,"dashboard");
  const access=await resolveAccess(data.token);
  const {operationalPeriodBounds}=await import("./operational-period");const {start,end}=operationalPeriodBounds(data.period);
  const {supabaseAdmin:d}=await import("@/integrations/supabase/client.server");
  const {data:summary,error}=await d.rpc("admin_operational_summary",{...(start?{p_from:start}:{}),...(end?{p_to:end}:{}),p_include_print:access.isSuperAdmin||access.permissions.includes("print")});
  if(error) throw new Error("Operational totals are unavailable. Refresh to try again.");
  return summary as unknown as OperationalSummary;
});
export const adminOperationalReportFn=createServerFn({method:"POST"}).inputValidator((d:unknown)=>z.object({token,period:z.enum(["today","week","month","all"])}).parse(d)).handler(async({data})=>{
  const {requireAdminPermission,resolveAccess}=await import("./admin-session.server");
  await requireAdminPermission(data.token,"reports");
  const access=await resolveAccess(data.token);
  const {operationalPeriodBounds}=await import("./operational-period");const {start,end}=operationalPeriodBounds(data.period);
  const {supabaseAdmin:d}=await import("@/integrations/supabase/client.server");
  const {data:summary,error}=await d.rpc("admin_operational_summary",{...(start?{p_from:start}:{}),...(end?{p_to:end}:{}),p_include_print:access.isSuperAdmin||access.permissions.includes("print")});
  if(error) throw new Error("Operational totals are unavailable. Refresh to try again.");
  return summary as unknown as OperationalSummary;
});
export const adminOperationalOrdersFn=createServerFn({method:"POST"}).inputValidator((d:unknown)=>z.object({token,page:z.number().int().min(1).max(100000).default(1),q:z.string().max(100).optional(),type:z.string().max(20).optional(),status:z.string().max(50).optional(),partner:z.string().max(100).optional(),customer:z.string().max(100).optional(),from:z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),to:z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional()}).parse(d)).handler(async({data})=>{
  const {requireAdminPermission,resolveAccess}=await import("./admin-session.server");await requireAdminPermission(data.token,"orders");const access=await resolveAccess(data.token);const printAllowed=access.isSuperAdmin||access.permissions.includes("print");
  const {supabaseAdmin:d}=await import("@/integrations/supabase/client.server");const {deliveryDateBounds}=await import("./logistics/operations");const {start,end}=deliveryDateBounds(data.from,data.to);
  let q=d.from("admin_operational_order_index").select("id,reference,source,order_type,status,created_at,updated_at,customer_name,partner_name,title",{count:"exact"});
  if(!printAllowed) q=q.neq("source","print");
  if(data.type) q=q.eq("order_type",data.type);
  if(data.status) q=q.eq("status",data.status);
  if(data.partner) q=q.ilike("partner_name",`%${data.partner}%`);
  if(data.customer) q=q.ilike("customer_name",`%${data.customer}%`);
  if(start) q=q.gte("created_at",start);if(end) q=q.lt("created_at",end);
  if(data.q){const term=data.q.replace(/[^\p{L}\p{N}\s-]/gu," ").trim();if(term) q=q.or(`reference.ilike.%${term}%,title.ilike.%${term}%`);}
  const {data:rows,count,error}=await q.order("created_at",{ascending:false}).order("source",{ascending:false}).order("id",{ascending:false}).range((data.page-1)*25,data.page*25-1);
  if(error) throw new Error("Order monitoring is unavailable. No results have been substituted.");return {orders:rows??[],total:count??0,printAllowed};
});
export const adminOperationalOrderDetailFn=createServerFn({method:"POST"}).inputValidator((d:unknown)=>z.object({token,id:z.string().min(1).max(100),source:z.enum(["grocery","service","marketplace","print"])}).parse(d)).handler(async({data})=>{
  const {requireAdminPermission}=await import("./admin-session.server");await requireAdminPermission(data.token,"orders");if(data.source==="print") await requireAdminPermission(data.token,"print");
  const {supabaseAdmin:d}=await import("@/integrations/supabase/client.server");
  const {data:o,error}=await d.from("admin_operational_order_index").select("id,title,customer_name,partner_name,status,created_at,updated_at").eq("id",data.id).eq("source",data.source).single();if(error||!o) throw new Error("Order not found");
  let history:{status:string;note:string|null;created_at:string}[]=[];
  if(data.source==="marketplace") {const {data:rows,error:e}=await d.from("mp_booking_status_history").select("status,note,created_at").eq("booking_id",data.id).order("created_at").order("id").limit(100);if(e) throw new Error("Order history is unavailable");history=rows??[];}
  if(!history.length) history=[{status:"Created",note:"Recorded creation time",created_at:o.created_at!},{status:o.status!,note:"Most recent recorded status; a full historical timeline is not stored for this source.",created_at:o.updated_at!}];
  return {order:o,history};
});
