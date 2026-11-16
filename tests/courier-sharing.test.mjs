import test from 'node:test'
import assert from 'node:assert/strict'
import {courierDispatchText,courierClosingReport,courierShareUrl,courierWhatsApp} from '../src/lib/courierSharing.ts'
const courier={id:'a',name:'Marcos'}
const order={id:'one',ticketNumber:19,status:'pronto',deliveryType:'entrega',motoboyId:'a',motoboyName:'Marcos',motoboyAssignedAt:'2026-11-16T02:30:00Z',customerName:'Cliente',customerPhone:'12999999999',customerAddress:'Rua A, 99 — Portão cinza',payment:'Dinheiro',paymentDetails:{changeFor:50,changeDue:20},total:30,deliveryFee:5.5,items:[{name:'Lanche',qty:2,notes:'Sem sal',removed:['cebola'],added:[{name:'queijo',qty:1}],beverageFlavor:'uva',gourmetFreeChoice:'cheddar',breadChoice:'frances'}]}
test('dispatch includes recipient, address, contact, item customizations, payment, change and fee',()=>{
 const text=courierDispatchText(order,courier.name)
 for(const value of ['00019','Marcos','Cliente','12999999999','Rua A, 99','Portão cinza','2x Lanche','Sem sal','sem cebola','1x queijo','uva','cheddar','francês','Dinheiro','50,00','20,00','30,00','5,50'])assert.ok(text.includes(value),value)
 assert.equal(courierWhatsApp('(12) 99999-9999'),'5512999999999')
 assert.equal(courierWhatsApp('5512999999999'),'5512999999999')
 assert.equal(courierShareUrl('',text),'')
 assert.ok(courierShareUrl('12999999999',text).startsWith('https://wa.me/5512999999999?text='))
})
test('daily report uses Sao Paulo dispatch date, courier isolation, full locations, totals and unknown fees',()=>{
 const rows=[order,{...order,id:'two',ticketNumber:20,deliveryFee:7},{...order,id:'unknown',ticketNumber:21,deliveryFee:null},{...order,id:'other',motoboyId:'b',deliveryFee:100},{...order,id:'cancel',status:'cancelado',deliveryFee:100}]
 const report=courierClosingReport(rows,'day','2026-11-15',courier)
 assert.ok(report.includes('Quantidade de entregas: 3'))
 assert.ok(report.includes('12,50'))
 assert.ok(report.includes('total parcial'))
 assert.equal((report.match(/Rua A, 99/g)||[]).length,3)
 assert.ok(courierClosingReport(rows,'day','2026-11-16',courier).includes('Quantidade de entregas: 0'))
})
test('week and month boundaries and extensive report contain every delivery',()=>{
 const week=courierClosingReport([order],'week','2026-11-15',courier)
 assert.ok(week.includes('09/11/2026 a 15/11/2026'))
 const rows=Array.from({length:200},(_,i)=>({...order,id:'row'+i,ticketNumber:i,deliveryFee:1}))
 const report=courierClosingReport(rows,'month','2026-11-01',courier)
 assert.ok(report.includes('01/11/2026 a 30/11/2026'))
 assert.ok(report.includes('Quantidade de entregas: 200'))
 assert.ok(report.includes('200,00'))
 assert.ok(report.includes('#00199'))
 assert.ok(report.length>12000)
 assert.equal(courierShareUrl('12999999999',report),'https://wa.me/5512999999999')
 assert.throws(()=>courierClosingReport(rows,'day','',courier))
})
