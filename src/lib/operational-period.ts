export type OperationalPeriod="today"|"week"|"month"|"all";
export function operationalPeriodBounds(period:OperationalPeriod,now=new Date()) {
  if(period==="all") return {};
  const indian=new Date(now.getTime()+330*60_000);
  const y=indian.getUTCFullYear(),m=indian.getUTCMonth(),d=indian.getUTCDate();
  let start=Date.UTC(y,m,d),end=start+86_400_000;
  if(period==="week") {start-=((indian.getUTCDay()+6)%7)*86_400_000;end=start+7*86_400_000;}
  if(period==="month"){start=Date.UTC(y,m,1);end=Date.UTC(y,m+1,1);}
  return {start:new Date(start-330*60_000).toISOString(),end:new Date(end-330*60_000).toISOString()};
}
