import type {OrderRecord} from '@/types/loyolas'
import {deliveryFee,deliveryTimestamp,filterDeliveryHistory,periodBounds,totalDeliveryFees,type DeliveryPeriod,type CourierReference} from './motoboyHistory.ts'
const money=(value:number)=>value.toLocaleString('pt-BR',{style:'currency',currency:'BRL'})
const date=(value:string)=>value&&Number.isFinite(new Date(value).getTime())?new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',dateStyle:'short',timeStyle:'short'}).format(new Date(value)):'Data não registrada'
export function courierWhatsApp(phone:string){
 const digits=phone.replace(/\D/g,'');const normalized=digits.startsWith('55')&&digits.length>=12?digits:'55'+digits
 return /^55[1-9][0-9]{9,10}$/.test(normalized)?normalized:''
}
export function courierShareUrl(phone:string,text:string){
 const destination=courierWhatsApp(phone)
 if(!destination)return ''
 return 'https://wa.me/'+destination+(text.length<=12000?'?text='+encodeURIComponent(text):'')
}
export function courierDispatchText(order:OrderRecord,courierName:string){
 const items=(order.items||[]).map(i=>`${i.qty}x ${i.name}${i.beverageFlavor?' · sabor '+i.beverageFlavor:''}${i.notes?' · '+i.notes:''}${i.removed?.length?' · sem '+i.removed.join(', '):''}${i.added?.length?' · adicionais: '+i.added.map(a=>`${a.qty}x ${a.name}`).join(', '):''}${i.gourmetFreeChoice&&i.gourmetFreeChoice!=='none'?' · gourmet: '+i.gourmetFreeChoice:''}${i.breadChoice?' · pão '+(i.breadChoice==='frances'?'francês':'hambúrguer'):''}`).join('\n')
 const details=(order as OrderRecord&{paymentDetails?:{changeFor?:number;changeDue?:number}}).paymentDetails
 return [`DESPACHO · Comanda #${String(order.ticketNumber).padStart(5,'0')}`,`Motoboy: ${courierName}`,`Cliente: ${order.customerName||'Não informado'}`,`Contato: ${order.customerPhone||'Não informado'}`,`Endereço: ${order.customerAddress||'Não informado'}`,order.deliveryFeeRegion?'Local: '+order.deliveryFeeRegion:'',`Itens:\n${items||'Consulte a comanda'}`,`Pagamento: ${order.payment}${details?.changeFor?' · troco para '+money(details.changeFor)+(details.changeDue!==undefined?' · devolver '+money(details.changeDue):''):''}`,`Valor do pedido: ${money(order.total)}`,`Taxa de entrega: ${deliveryFee(order)===null?'Não registrada':money(deliveryFee(order)!)}`,'Confira recebimento e troco no Gestor.'].filter(Boolean).join('\n')
}
export function courierClosingReport(orders:OrderRecord[],period:Extract<DeliveryPeriod,'day'|'week'|'month'>,anchor:string,courier:CourierReference){
 const bounds=periodBounds(period,anchor);if(!bounds)throw Error('Selecione um período válido.')
 const history=filterDeliveryHistory(orders,period,anchor,courier)
 const end=new Date(bounds.end+'T12:00:00Z');end.setUTCDate(end.getUTCDate()-1)
 const display=(s:string)=>s.split('-').reverse().join('/')
 const missing=history.filter(o=>deliveryFee(o)===null).length
 return ['RELATÓRIO DE FECHAMENTO · TAXAS DE ENTREGA',`Motoboy: ${courier.name}`,`Período ${period==='day'?'diário':period==='week'?'semanal':'mensal'}: ${display(bounds.start)} a ${display(end.toISOString().slice(0,10))}`,`Quantidade de entregas: ${history.length}`,'Horário: São Paulo','',...history.map((o,i)=>`${i+1}. #${String(o.ticketNumber).padStart(5,'0')} · ${date(deliveryTimestamp(o))}\nLocal: ${o.customerAddress||o.deliveryFeeRegion||'Não informado'}\nTaxa: ${deliveryFee(o)===null?'Não registrada':money(deliveryFee(o)!)}`),'',`TOTAL DAS TAXAS: ${money(totalDeliveryFees(history))}`,missing?`${missing} entrega(s) sem taxa registrada; total parcial.`:'','Diárias não incluídas. Relatório para conferência; não confirma pagamento.'].filter(Boolean).join('\n')
}
