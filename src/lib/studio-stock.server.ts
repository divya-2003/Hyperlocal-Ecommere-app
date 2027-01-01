import type { Db } from "./studio.server";
/** All customer and seller product reads share the expiry-aware projection. */
export async function withBatchStock<T extends {id:string; stock_qty?: number|null; batch_tracked?:boolean}>(d: Db, rows: T[]): Promise<T[]> {
 const ids=rows.filter(l=>l.batch_tracked).map(l=>l.id);
 if(!ids.length) return rows;
 const {data,error}=await d.rpc("studio_batch_stock",{p_ids:ids});
 if(error) throw new Error("Product availability could not be checked. Please try again.");
 const quantities=new Map<string,number>((data??[]).map((r:{listing_id:string;available_qty:number})=>[r.listing_id,r.available_qty]));
 return rows.map(l=>l.batch_tracked?{...l,stock_qty:quantities.get(l.id)??0}:l);
}
