import {test} from 'node:test'
import assert from 'node:assert/strict'
import {templateMessage} from '../supabase/functions/customer-whatsapp/messages.ts'
const cfg={courierTemplate:'loyolas_despacho_motoboy'}
const job={kind:'courier',phone:'5512999999988',payload:{name:'João',ticket:42,customer:'Ana',contact:'12999999977',address:'Rua Um, 123, Centro; referência: portão azul',items:[{qty:2,name:'X-salada',notes:'Bem passado',removed:['cebola'],added:[{qty:1,name:'bacon'}]}],payment:'Dinheiro',total:57,deliveryFee:7}}
test('dispatch template targets the courier and contains delivery and payment data',()=>{
 const m=templateMessage(cfg,job),p=m.template.components[0].parameters.map(p=>p.text)
 assert.equal(m.to,job.phone);assert.equal(m.template.name,cfg.courierTemplate)
 assert.deepEqual(p.slice(0,5),['João','42','Ana','12999999977',job.payload.address])
 assert.match(p[5],/2x X-salada.*Bem passado.*sem cebola.*1x bacon/)
 assert.equal(p[6],'Dinheiro');assert.match(p[7],/57,00.*7,00/)
 assert.doesNotMatch(p.join(' '),/pago|pagamento confirmado/i)
})
test('missing template cannot silently use customer status template',()=>assert.throws(()=>templateMessage({},job),/não configurado/))
test('missing address stays explicit and whitespace is normalized',()=>{
 const m=templateMessage(cfg,{...job,payload:{...job.payload,address:'',name:'João\n Silva'}})
 assert.equal(m.template.components[0].parameters[0].text,'João Silva')
 assert.equal(m.template.components[0].parameters[4].text,'Não informado')
})
