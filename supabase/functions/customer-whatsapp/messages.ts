export function validConnection(c:any):boolean{return !!c&&/^v\d{2}\.0$/.test(c.apiVersion||'')&&/^\d+$/.test(c.phoneNumberId||'')&&typeof c.accessToken==='string'&&c.accessToken.length>20&&['otpTemplate','orderTemplate','birthdayTemplate'].every(k=>/^[a-z0-9_]{1,100}$/.test(c[k]||''))}
export function templateMessage(c:any,j:any){
 if(j.kind==='courier') return courierTemplateMessage(c,j)
 const values=j.kind==='otp'?[j.payload.code]:j.kind==='birthday'?[j.payload.name,j.payload.code,'72 horas']:[j.payload.name,String(j.payload.ticket),j.payload.phase]
 const components:any[]=[{type:'body',parameters:values.map(text=>({type:'text',text:String(text||'Cliente').replace(/\s+/g,' ').trim().slice(0,200)}))}]
 if(j.kind==='otp')components.push({type:'button',sub_type:'url',index:'0',parameters:[{type:'text',text:j.payload.code}]})
 return {messaging_product:'whatsapp',to:j.phone,type:'template',template:{name:c[j.kind==='otp'?'otpTemplate':j.kind==='birthday'?'birthdayTemplate':'orderTemplate'],language:{code:'pt_BR'},components}}
}

export function courierTemplateMessage(c:any,j:any){
 if(!/^[a-z0-9_]{1,100}$/.test(c.courierTemplate||'')) throw Error('Modelo de despacho não configurado')
 const p=j.payload
 const clean=(v:any,max=300)=>{const text=String(v??'').replace(/\s+/g,' ').trim();return text.length>max?text.slice(0,max-20)+'… consulte a comanda':text||'Não informado'}
 const money=(v:any)=>Number.isFinite(Number(v))?Number(v).toLocaleString('pt-BR',{style:'currency',currency:'BRL'}):'Não informado'
 const items=(Array.isArray(p.items)?p.items:[]).map((i:any)=>`${i.qty}x ${i.name}${i.notes?' ('+i.notes+')':''}${i.removed?.length?' sem '+i.removed.join(', '):''}${i.added?.length?' adicionais: '+i.added.map((a:any)=>typeof a==='string'?a:`${a.qty||1}x ${a.name}`).join(', '):''}${i.beverageFlavor?' sabor '+i.beverageFlavor:''}`).join('; ')
 const values=[clean(p.name,80),clean(p.ticket,20),clean(p.customer,100),clean(p.contact,30),clean(p.address,500),clean(items,1000),clean(p.payment,100)+(p.paymentDetails?.changeFor?' (troco para '+money(p.paymentDetails.changeFor)+'; devolver '+money(p.paymentDetails.changeDue)+')':''),`Pedido: ${money(p.total)}; frete: ${money(p.deliveryFee)}. Confira recebimento e troco no Gestor.`]
 return {messaging_product:'whatsapp',to:j.phone,type:'template',template:{name:c.courierTemplate,language:{code:'pt_BR'},components:[{type:'body',parameters:values.map(text=>({type:'text',text}))}]}}
}

