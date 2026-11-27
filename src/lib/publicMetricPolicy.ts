export type PublicMetricEvent='page_view'|'menu_view'|'menu_click'|'order_start'
export type PublicMetricPage='landing'|'menu'
export function publicMetricPage(mode:string,path:string,search:string,hash:string):PublicMetricPage|null{
 if(mode==='gestao'||search||!['','#inicio','#cardapio','#historia','#avaliacoes','#instagram','#localizacao','#loja'].includes(hash))return null
 return path==='/'?'landing':path==='/loja'?'menu':null
}
export function publicMetricPayload(page:PublicMetricPage,event:PublicMetricEvent){
 if(!['landing','menu'].includes(page)||!['page_view','menu_view','menu_click','order_start'].includes(event))throw Error('Métrica inválida')
 return {p_page:page,p_event:event}
}
