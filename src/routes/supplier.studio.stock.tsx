import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { StudioStock } from "@/components/studio/StudioStock";
export const Route=createFileRoute("/supplier/studio/stock")({validateSearch:z.object({view:z.string().optional(),page:z.number().optional()}),component:()=> <StudioStock/>,head:()=>({meta:[{title:"Stock Management — Kartogo Partner Studio"},{name:"description",content:"Batch receipts, expiry alerts, FEFO stock handling and inventory movements."},{name:"robots",content:"noindex"}]})});
