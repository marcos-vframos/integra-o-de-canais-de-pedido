import {test} from 'node:test'
import assert from 'node:assert/strict'
import {validateDeliveryCircuit} from '../src/lib/deliveryAreas.ts'
import {selectFeeReference,feeForRoadRoute} from '../supabase/functions/_shared/deliveryQuote.ts'
test('delivery circuit requires a simple nonzero polygon with at least three distinct valid points',()=>{
 assert.ok(validateDeliveryCircuit([[0,0],[1,0]]))
 assert.equal(validateDeliveryCircuit([[0,0],[1,0],[1,1],[0,1]]),null)
 assert.ok(validateDeliveryCircuit([[0,0],[1,1],[0,1],[1,0]]))
 assert.ok(validateDeliveryCircuit([[0,0],[1,0],[2,0]]))
 assert.ok(validateDeliveryCircuit([[0,0],[1,0],[1,1],[0,0]]))
 assert.ok(validateDeliveryCircuit([[91,0],[1,0],[1,1]]))
})
test('a registered circuit takes its fixed fee for destinations inside the polygon',()=>{
 const polygon=[[-22.93,-45.48],[-22.92,-45.48],[-22.92,-45.47]]
 const circuit={id:'c',name:'Circuito',lat:-22.925,lng:-45.475,fee:9.5,description:JSON.stringify({polygon,fixedFee:true})}
 const row=selectFeeReference([{id:'other',name:'Bairro',lat:-22.922,lng:-45.477,fee:20},circuit],{lat:-22.922,lng:-45.477})
 assert.equal(row.id,'c')
 assert.equal(feeForRoadRoute(row,{distanceKm:15}),9.5)
})
