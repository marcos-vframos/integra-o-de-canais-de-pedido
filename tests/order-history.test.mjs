import {test} from 'node:test'
import assert from 'node:assert/strict'
import {businessDay,groupOrdersByDay,periodIncludes,reportRecords,summarySeries} from '../src/lib/orderHistory.ts'
test('business day and month boundaries use Sao Paulo instead of UTC',()=>{
 assert.equal(businessDay('2026-11-13T01:30:00Z'),'2026-11-12')
 assert.equal(periodIncludes('2026-12-01T01:00:00Z','month','2026-11'),true)
 assert.equal(periodIncludes('bad','all',''),false)
})
const order={id:'a',items:[{name:'Bauru',qty:2,price:15}],total:30,payment:'Pix',origin:'balcao',created:'2026-11-12T22:00:00Z'}
const closure={id:'c',closedAt:'2026-11-12T23:00:00Z',ordersCount:1,grossTotal:30,discount:2,netTotal:28,byOriginTotals:{balcao:30}}
test('closed order snapshots and live orders are counted once, cancelled orders excluded',()=>{
 const records=reportRecords([closure],[{...order,closureId:'c'},{...order,id:'b'},{...order,id:'x',status:'cancelado'}])
 assert.equal(records.length,2)
 assert.equal(records.reduce((n,c)=>n+c.netTotal,0),58)
 assert.equal(summarySeries(records,'all')[0].pedidos,2)
})
test('calendar groups preserve all orders and sort newest business date first',()=>{
 const groups=groupOrdersByDay([order,{...order,id:'b',created:'2026-11-13T01:00:00Z'},{...order,id:'c',created:'2026-11-13T15:00:00Z'}])
 assert.equal(groups[0].day,'2026-11-13');assert.equal(groups[1].orders.length,2)
})
