import test from 'node:test'
import assert from 'node:assert/strict'
import {operatingShift,orderShiftDay,summarizeShift} from '../src/lib/operatingShift.ts'
const order=(id,created,origin='balcao',extra={})=>({id,created,origin,status:'concluído',total:20,discount:0,deliveryFee:0,deliveryType:'retirada',items:[{name:'Item',price:20,qty:1,analytics_cost:{unit_cost:5,basis:'historic'}}],paymentDetails:{analytics_economics:{payment_fee:1}},...extra})
test('17:00 and 03:00 boundaries use Brasilia independently of host time; month/year rollover',()=>{
 assert.equal(operatingShift(new Date('2026-12-01T02:59:59-03:00')).day,'2026-11-30')
 assert.equal(operatingShift(new Date('2026-12-01T03:00:00-03:00')).active,false)
 assert.equal(operatingShift(new Date('2026-12-01T03:00:00-03:00')).day,'2026-12-01')
 assert.equal(operatingShift(new Date('2026-12-01T16:59:59-03:00')).active,false)
 assert.equal(operatingShift(new Date('2026-12-01T17:00:00-03:00')).active,true)
 assert.equal(orderShiftDay('2027-01-01T01:00:00-03:00'),'2026-12-31')
 assert.equal(orderShiftDay('2026-12-01T03:00:00-03:00'),null)
 assert.equal(orderShiftDay('bad'),null)
})
test('turn counts accepted orders; money counts only completed; no tests, cancellations, out-of-hours or future orders',()=>{
 const rows=[order('a','2026-11-27T17:00:00-03:00'),order('b','2026-11-28T02:59:59-03:00','online'),order('c','2026-11-27T18:00:00-03:00','online',{status:'pendente'}),order('d','2026-11-27T18:00:00-03:00','balcao',{status:'cancelado'}),order('e','2026-11-27T18:00:00-03:00','balcao',{paymentDetails:{integrationTest:true}}),order('f','2026-11-27T16:59:59-03:00'),order('g','2026-11-28T03:00:00-03:00')]
 const r=summarizeShift(rows,'2026-11-27');assert.equal(r.counter,1);assert.equal(r.online,2);assert.equal(r.revenue,40);assert.equal(r.contribution,28);assert.equal(r.points[9].online,1)
 const live=summarizeShift(rows,'2026-11-27',Date.parse('2026-11-27T19:00:00-03:00'));assert.equal(live.revenue,20);assert.equal(live.points[3].revenue,null)
 assert.equal(summarizeShift(rows,'2026-11-28').count,0)
})
test('unknown channel is reported, missing historical cost remains unknown along entire cumulative line',()=>{
 const rows=[order('a','2026-11-27T18:00:00-03:00',undefined,{origin:undefined,items:[{name:'Item',price:20,qty:1}]}),order('b','2026-11-27T19:00:00-03:00','online')]
 const r=summarizeShift(rows,'2026-11-27');assert.equal(r.unknown,1);assert.equal(r.counter,0);assert.equal(r.contribution,null);assert.equal(r.points[2].contribution,null);assert.equal(r.points[9].contribution,null);assert.equal(r.points[9].revenue,40)
})
test('negative contribution stays negative, decimal amounts are summed in cents',()=>{
 const rows=[order('a','2026-11-27T18:00:00-03:00','balcao',{items:[{name:'Item',price:20,qty:1,analytics_cost:{unit_cost:30,basis:'historic'}}]})]
 assert.equal(summarizeShift(rows,'2026-11-27').contribution,-11)
 assert.equal(summarizeShift([],'2026-11-27').revenue,0)
})
