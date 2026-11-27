import test from 'node:test'
import assert from 'node:assert/strict'
import {validateShiftPeriod,periodForDay,periodLabel} from '../src/lib/shiftPeriod.ts'
test('period validation accepts minute precision and rejects invalid or zero length periods',()=>{
 assert.deepEqual(validateShiftPeriod({startTime:'08:15',endTime:'18:45'}),{startTime:'08:15',endTime:'18:45'})
 for(const p of [{startTime:'25:00',endTime:'03:00'},{startTime:'7:00',endTime:'03:00'},{startTime:'17:00',endTime:'17:00'},{startTime:'17:00',endTime:'03:60'}])assert.throws(()=>validateShiftPeriod(p))
})
test('future configuration never reinterprets an earlier shift; schedule order is immaterial',()=>{
 const schedule={revision:2,periods:[{day:'2026-11-29',startTime:'09:30',endTime:'18:45'},{day:'2026-11-28',startTime:'18:00',endTime:'04:00'}]}
 assert.equal(periodForDay('2026-11-27',schedule).startTime,'17:00')
 assert.equal(periodForDay('2026-11-28',schedule).startTime,'18:00')
 assert.equal(periodForDay('2026-12-01',schedule).endTime,'18:45')
 assert.match(periodLabel(periodForDay('2026-11-28',schedule)),/dia seguinte/)
 assert.doesNotMatch(periodLabel(periodForDay('2026-12-01',schedule)),/dia seguinte/)
})
