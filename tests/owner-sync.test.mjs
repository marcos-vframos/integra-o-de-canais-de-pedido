import test from 'node:test'
import assert from 'node:assert/strict'
import {mergeControlRows,controlCursor} from '../src/lib/controlSync.ts'
test('incremental refresh updates identities once and full refresh reconciles deletions',()=>{
 const old=[{id:'a',value:1},{id:'b',value:2}]
 assert.deepEqual(mergeControlRows(old,[{id:'a',value:3}],false),[{id:'a',value:3},{id:'b',value:2}])
 assert.deepEqual(mergeControlRows(old,[{id:'a',value:3}],true),[{id:'a',value:3}])
 assert.equal(controlCursor([{updated:'2026-11-18T12:00:10Z'}],'updated'),'2026-11-18T12:00:05.000Z')
 assert.equal(controlCursor([{updated:'bad'}],'updated'),null)
})
