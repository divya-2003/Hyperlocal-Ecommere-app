import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
const base=z.object({token:z.string().min(10),partnerId:z.string().uuid().nullable().optional()});
export const studioStockFn=createServerFn({method:"POST"}).inputValidator((d:unknown)=>base.extend({page:z.number().int().min(1).max(10000).default(1),view:z.string().default("batches")}).parse(d)).handler(async({data})=>{
 const {requireStudio,studioResult}=await import("./studio.server");
 return studioResult(async()=>{
  const {partner,d}=await requireStudio(data.token,{partnerId:data.partnerId,page:"stock"});
  const {data:summary,error:summaryError}=await d.rpc("studio_grocery_summary",{p_partner:partner.id});
  if(summaryError) throw new Error("Stock summary could not be loaded");
  if(data.view==="movements") {
   const {data:rows,count,error}=await d.from("mp_inventory_movements").select("id,change,qty_after,reason,reservation_status,created_at,listing:mp_listings(name)",{count:"exact"}).eq("partner_id",partner.id).order("created_at",{ascending:false}).order("id",{ascending:false}).range((data.page-1)*20,data.page*20-1);
   if(error) throw new Error("Stock history could not be loaded");
   return {summary,batches:[],movements:rows??[],total:count??0};
  }
  const {data:rows,count,error}=await d.from("inventory_batches").select("*,listing:mp_listings(name,sku)",{count:"exact"}).eq("partner_id",partner.id).order("expiry_date",{ascending:true,nullsFirst:false}).order("purchase_date").order("id").range((data.page-1)*20,data.page*20-1);
  if(error) throw new Error("Batches could not be loaded");
  return {summary,batches:rows??[],movements:[],total:count??0};
 });
});
export const receiveStudioBatchFn=createServerFn({method:"POST"}).inputValidator((d:unknown)=>base.extend({listingId:z.string().uuid(),receiptId:z.string().uuid(),batchNumber:z.string().trim().min(1).max(80),quantity:z.number().int().min(1).max(100000),purchaseDate:z.string().regex(/^\d{4}-\d{2}-\d{2}$/),expiryDate:z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),supplier:z.string().trim().max(120).default(""),invoice:z.string().trim().max(120).default(""),opening:z.boolean().default(false)}).parse(d)).handler(async({data})=>{
 const {requireStudio,studioResult}=await import("./studio.server");
 return studioResult(async()=>{
  const {partner,d}=await requireStudio(data.token,{partnerId:data.partnerId,page:"stock",write:true});
  const {data:id,error}=await d.rpc("studio_receive_batch",{p_partner:partner.id,p_listing:data.listingId,p_receipt:data.receiptId,p_number:data.batchNumber,p_qty:data.quantity,p_purchase:data.purchaseDate,p_expiry:data.expiryDate,p_supplier:data.supplier,p_invoice:data.invoice,p_opening:data.opening});
  if(error) throw new Error(error.message?.includes("opening")||error.message?.includes("reservations")?error.message:"Batch receipt could not be saved. Check dates, quantity and duplicate batch number.");
  return {id};
 });
});
export const adjustStudioBatchFn=createServerFn({method:"POST"}).inputValidator((d:unknown)=>base.extend({id:z.string().uuid(),remaining:z.number().int().min(0).max(100000),reason:z.string().trim().min(5).max(300)}).parse(d)).handler(async({data})=>{
 const {requireStudio,studioResult}=await import("./studio.server");
 return studioResult(async()=>{
  const {partner,d}=await requireStudio(data.token,{partnerId:data.partnerId,page:"stock",write:true});
  const {error}=await d.rpc("studio_adjust_batch",{p_partner:partner.id,p_batch:data.id,p_remaining:data.remaining,p_reason:data.reason});
  if(error) throw new Error("Adjustment rejected. Remaining stock must cover reservations and cannot exceed the received quantity.");
  return true;
 });
});
export const studioPurchasesFn=createServerFn({method:"POST"}).inputValidator((d:unknown)=>base.extend({page:z.number().int().min(1).max(10000).default(1)}).parse(d)).handler(async({data})=>{
 const {requireStudio,studioResult}=await import("./studio.server");
 return studioResult(async()=>{
  const {partner,d}=await requireStudio(data.token,{partnerId:data.partnerId,page:"replenishment"});
  const {data:rows,count,error}=await d.from("purchase_orders").select("*,items:purchase_order_items(*)",{count:"exact"}).eq("partner_id",partner.id).order("created_at",{ascending:false}).order("id",{ascending:false}).range((data.page-1)*20,data.page*20-1);
  if(error) throw new Error("Purchase history could not be loaded");
  return {orders:rows??[],total:count??0};
 });
});
export const saveStudioPurchaseFn=createServerFn({method:"POST"}).inputValidator((d:unknown)=>base.extend({id:z.string().uuid(),supplier:z.string().trim().min(2).max(120),invoice:z.string().trim().max(120).default(""),notes:z.string().trim().max(500).default(""),items:z.array(z.object({listingId:z.string().uuid(),quantity:z.number().int().min(1).max(100000),unitCost:z.number().min(0).max(1000000)})).min(1).max(50)}).parse(d)).handler(async({data})=>{
 const {requireStudio,studioResult}=await import("./studio.server");
 return studioResult(async()=>{
  const {partner,d}=await requireStudio(data.token,{partnerId:data.partnerId,page:"replenishment",write:true});
  const {error}=await d.rpc("studio_create_purchase",{p_partner:partner.id,p_id:data.id,p_supplier:data.supplier,p_invoice:data.invoice,p_notes:data.notes,p_items:data.items});
  if(error) throw new Error("Purchase could not be saved. Check products and quantities; duplicate products are not allowed.");
  return {id:data.id};
 });
});
export const receiveStudioPurchaseFn=createServerFn({method:"POST"}).inputValidator((d:unknown)=>base.extend({id:z.string().uuid(),batches:z.array(z.object({listingId:z.string().uuid(),receiptId:z.string().uuid(),batchNumber:z.string().trim().max(80),purchaseDate:z.string().regex(/^\d{4}-\d{2}-\d{2}$/),expiryDate:z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable()})).max(50).default([])}).parse(d)).handler(async({data})=>{
 const {requireStudio,studioResult}=await import("./studio.server");
 return studioResult(async()=>{
  const {partner,d}=await requireStudio(data.token,{partnerId:data.partnerId,page:"replenishment",write:true});
  const {error}=await d.rpc("studio_receive_purchase",{p_partner:partner.id,p_id:data.id,p_batches:data.batches});
  if(error) throw new Error(error.message?.includes("batch")?"This purchase contains batch-tracked products. Receive those through Stock Management using their actual batch details.":"Goods could not be received. No stock changes were saved.");
  return true;
 });
});
