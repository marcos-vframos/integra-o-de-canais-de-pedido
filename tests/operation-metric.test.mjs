import {test} from 'node:test'
import assert from 'node:assert/strict'
import {operationMetric} from '../src/lib/operationMetric.ts'
test('telemetry emits only bounded nonpersonal fields',()=>{
 const value=operationMetric('checkout',false,Infinity,700,true)
 assert.deepEqual(value,{p_operation:'checkout',p_outcome:'failure',p_duration:0,p_status:0,p_test:true})
 assert.equal(operationMetric('delivery',true,999999,200,false).p_duration,120000)
 assert.equal(operationMetric('delivery',true,-10,0,false).p_duration,0)
})
