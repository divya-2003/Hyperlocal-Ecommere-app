/** Pure event identity: ordinary order notifications retain the existing database guard. */
export function notificationEventKey(input:{type:string;eventKey?:string|null;stockAlertId?:string|null}):string|null {
  if(input.eventKey) return input.eventKey;
  if(input.type==="BACK_IN_STOCK"&&input.stockAlertId) return `back-in-stock:${input.stockAlertId}`;
  return null;
}

export function stockMovementEventKey(listingId:string,movementId:string,availableStock:number):string {
  return `partner-stock:${listingId}:${movementId}:${availableStock<=0?"out":"low"}`;
}
