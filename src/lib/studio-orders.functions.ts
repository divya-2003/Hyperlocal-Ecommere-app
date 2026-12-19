import {createServerFn} from "@tanstack/react-start";
import {z} from "zod";
const base=z.object({token:z.string().min(10),partnerId:z.string().uuid().nullable().optional()});
export const listStudioOrdersFn=createServerFn({method:"POST"}).inputValidator((d:unknown)=>base.extend({page:z.number().int().min(1).default(1),status:z.string().max(40).optional()}).parse(d)).handler(async({data})=>{
  const {requireStudio,studioResult}=await import("./studio.server");
  return studioResult(async()=>{
    const {partner,d}=await requireStudio(data.token,{partnerId:data.partnerId,page:"orders"});
    let q=d.from("mp_bookings").select("id,booking_code,customer_name,status,created_at,details,listing:mp_listings(name)",{count:"exact"}).eq("partner_id",partner.id).eq("transaction_type","PRODUCT_ORDER").is("appointment_type",null).or("details->>store_visit.is.null,details->>store_visit.eq.false");
    if(data.status) q=q.eq("status",data.status);
    const {data:rows,count,error}=await q.order("created_at",{ascending:false}).order("id",{ascending:false}).range((data.page-1)*20,data.page*20-1);
    if(error) throw new Error("Could not load product orders");
    return {orders:rows??[],total:count??0};
  });
});
export const actStudioOrderFn=createServerFn({method:"POST"}).inputValidator((d:unknown)=>base.extend({id:z.string().uuid(),action:z.enum(["ACCEPT","REJECT","PREPARE","COMPLETE","CANCEL"])}).parse(d)).handler(async({data})=>{
  const {requireStudio,studioResult,notifyCustomer}=await import("./studio.server");
  const {studioOrderNext}=await import("./studio-orders");
  return studioResult(async()=>{
    const {partner,d}=await requireStudio(data.token,{partnerId:data.partnerId,page:"orders",write:true});
    const {data:o,error}=await d.from("mp_bookings").select("id,status,customer_phone,transaction_type,appointment_type,details").eq("id",data.id).eq("partner_id",partner.id).single();
    if(error || !o || o.transaction_type!=="PRODUCT_ORDER" || o.appointment_type || o.details?.store_visit) throw new Error("Product order not found");
    const next=studioOrderNext(o.status,data.action);
    const {data:updated,error:saveError}=await d.from("mp_bookings").update({status:next}).eq("id",o.id).eq("partner_id",partner.id).eq("status",o.status).select("id").maybeSingle();
    if(saveError || !updated) throw new Error("The order changed. Refresh before trying again.");
    await d.from("mp_booking_status_history").insert({booking_id:o.id,status:next,note:`Seller: ${data.action.toLowerCase()}`});
    await notifyCustomer(o.customer_phone,{type:next==="CANCELLED"?"BOOKING_CANCELLED":next==="SERVICE_COMPLETED"?"BOOKING_COMPLETED":next==="SERVICE_STARTED"?"ORDER_PREPARING":"BOOKING_CONFIRMED",refId:o.id,body:`Your order with ${partner.name} is ${next.toLowerCase().replaceAll("_"," ")}.`});
    return {status:next};
  });
});
