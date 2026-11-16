import test from 'node:test'
import assert from 'node:assert/strict'
import {groupDeliveryHistoryByDay,totalDeliveryFees} from '../src/lib/motoboyHistory.ts'
test('daily groups use Sao Paulo dispatch date, newest first, retain all entries and exact daily totals',()=>{
 const rows=[{id:'a',motoboyAssignedAt:'2026-11-16T02:30:00Z',deliveryFee:10},{id:'b',motoboyAssignedAt:'2026-11-16T03:30:00Z',deliveryFee:11},{id:'c',motoboyAssignedAt:'2026-11-15T12:00:00Z',deliveryFee:5},{id:'unknown',created:'invalid',deliveryFee:null}]
 const groups=groupDeliveryHistoryByDay(rows)
 assert.deepEqual(groups.map(g=>g.day),['2026-11-16','2026-11-15','sem-data'])
 assert.deepEqual(groups.map(g=>g.orders.length),[1,2,1])
 assert.deepEqual(groups.map(g=>totalDeliveryFees(g.orders)),[11,15,0])
 assert.equal(groups.flatMap(g=>g.orders).length,rows.length)
 assert.deepEqual(groupDeliveryHistoryByDay([]),[])
})
