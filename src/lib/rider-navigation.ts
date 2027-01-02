export const RIDER_VIEWS = ["home", "orders", "earnings", "history", "account"] as const;
export type RiderView = typeof RIDER_VIEWS[number];
export function riderView(value?: string): RiderView {
 return RIDER_VIEWS.includes(value as RiderView) ? value as RiderView : "home";
}
export function indiaDay(iso: string) { return new Date(Date.parse(iso)+19800000).toISOString().slice(0,10); }
export function historyMatches(iso: string, period: string, today: string, from?: string, to?: string) {
 if(!Number.isFinite(Date.parse(iso))) return false;
 const day=indiaDay(iso);const start=new Date(`${today}T00:00:00Z`);
 if(period==="today") return day===today;
 if(period==="yesterday") return day===new Date(start.getTime()-86400000).toISOString().slice(0,10);
 if(period==="week") { const weekday=(start.getUTCDay()+6)%7; return day>=new Date(start.getTime()-weekday*86400000).toISOString().slice(0,10)&&day<=today; }
 if(period==="month") return day>=`${today.slice(0,7)}-01`&&day<=today;
 if(period==="custom") return !!from&&!!to&&day>=from&&day<=to;
 return true;
}
