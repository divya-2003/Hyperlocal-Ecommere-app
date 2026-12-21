import {createServerFn} from "@tanstack/react-start";
import {z} from "zod";
const base=z.object({token:z.string().min(10).max(800)});
export const adminCustomerRecordsFn=createServerFn({method:"POST"}).inputValidator((d:unknown)=>base.extend({page:z.number().int().min(1).default(1),name:z.string().max(100).optional()}).parse(d)).handler(async({data})=>{
  await (await import("./admin-session.server")).requireAdminPermission(data.token,"customers");const {supabaseAdmin:d}=await import("@/integrations/supabase/client.server");
  let q=d.from("customers").select("id,name,email,address,created_at,whatsapp_marketing_opt_in,whatsapp_marketing_opt_in_at",{count:"exact"});if(data.name) q=q.ilike("name",`%${data.name}%`);
  const {data:rows,count,error}=await q.order("created_at",{ascending:false}).order("id",{ascending:false}).range((data.page-1)*20,data.page*20-1);if(error) throw new Error("Customer profiles are unavailable");return {customers:rows??[],total:count??0};
});
export const adminCustomerHistoryFn=createServerFn({method:"POST"}).inputValidator((d:unknown)=>base.extend({id:z.string().uuid()}).parse(d)).handler(async({data})=>{
  const {requireAdminPermission,resolveAccess}=await import("./admin-session.server");await requireAdminPermission(data.token,"customers");const access=await resolveAccess(data.token);
  const {supabaseAdmin:d}=await import("@/integrations/supabase/client.server");const {data:profile,error}=await d.from("customers").select("phone").eq("id",data.id).single();if(error||!profile) throw new Error("Customer not found");
  let history=d.from("admin_operational_order_index").select("id,reference,order_type,title,status,created_at",{count:"exact"}).eq("customer_phone",profile.phone);
  if(!(access.isSuperAdmin||access.permissions.includes("print"))) history=history.neq("source","print");
  const [orders,feedback]=await Promise.all([history.order("created_at",{ascending:false}).order("source",{ascending:false}).order("id",{ascending:false}).limit(20),d.from("product_reviews").select("id,product_name,rating,feedback,created_at",{count:"exact"}).eq("customer_phone",profile.phone).order("created_at",{ascending:false}).order("id",{ascending:false}).limit(10)]);
  if(orders.error||feedback.error) throw new Error("Customer history is unavailable");return {orders:orders.data??[],orderCount:orders.count??0,feedback:feedback.data??[],feedbackCount:feedback.count??0};
});
