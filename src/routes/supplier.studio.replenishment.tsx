import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { StudioPurchases } from "@/components/studio/StudioPurchases";
export const Route=createFileRoute("/supplier/studio/replenishment")({validateSearch:z.object({page:z.number().optional()}),component:()=> <StudioPurchases/>,head:()=>({meta:[{title:"Purchase / Replenishment — Kartogo Partner Studio"},{name:"description",content:"Record supplier purchases and receive goods into your business inventory."},{name:"robots",content:"noindex"}]})});
