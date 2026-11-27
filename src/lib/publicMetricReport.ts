import type {PublicMetricEvent,PublicMetricPage} from './publicMetricPolicy.ts'
export type PublicMetricRow={day:string;page:PublicMetricPage;event:PublicMetricEvent;count:number}
export type PublicMetricReport={enabled:boolean;startedAt:string|null;updatedAt:string;revision:number;series:PublicMetricRow[]}
export function publicMetricTotals(rows:PublicMetricRow[]){
 const totals={landing:0,menuViews:0,menuClicks:0,orderStarts:0}
 for(const row of rows){if(!Number.isSafeInteger(row.count)||row.count<0)continue
  if(row.event==='page_view'&&row.page==='landing')totals.landing+=row.count
  if(row.event==='menu_view')totals.menuViews+=row.count
  if(row.event==='menu_click')totals.menuClicks+=row.count
  if(row.event==='order_start')totals.orderStarts+=row.count
 }
 return totals
}
