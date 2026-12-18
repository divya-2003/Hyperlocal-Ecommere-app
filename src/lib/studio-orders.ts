export const STUDIO_ORDER_ACTIONS = {
  BOOKING_REQUESTED:["ACCEPT","REJECT"],
  PROVIDER_CONFIRMED:["PREPARE","CANCEL"],
  SERVICE_STARTED:["COMPLETE","CANCEL"],
  SERVICE_COMPLETED:[],CANCELLED:[],
} as const;
export type StudioOrderAction = "ACCEPT"|"REJECT"|"PREPARE"|"COMPLETE"|"CANCEL";
export function studioOrderNext(status:string,action:StudioOrderAction) {
  const allowed=STUDIO_ORDER_ACTIONS[status as keyof typeof STUDIO_ORDER_ACTIONS] as readonly string[]|undefined;
  if(!allowed?.includes(action)) throw new Error("This action is not available for the order's current status");
  return {ACCEPT:"PROVIDER_CONFIRMED",REJECT:"CANCELLED",PREPARE:"SERVICE_STARTED",COMPLETE:"SERVICE_COMPLETED",CANCEL:"CANCELLED"}[action];
}
