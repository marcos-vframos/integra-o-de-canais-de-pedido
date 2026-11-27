import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
import ts from 'typescript'
const source=ts.transpileModule(readFileSync(new URL('../src/lib/ownerPin.ts',import.meta.url),'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText
function session(send){
 const storage=new Map(),events=[]
 const context={exports:{},Event,window:{dispatchEvent:e=>events.push(e.type)},sessionStorage:{setItem:(k,v)=>storage.set(k,v),getItem:k=>storage.get(k)||null,removeItem:k=>storage.delete(k)},require:()=>({__esModule:true,default:{send},tenantId:'isolated-tenant'})}
 vm.runInNewContext(source,context)
 return {...context.exports,storage,events}
}
test('owner access restores only for the same user and tab reload; departure forgets it immediately',async()=>{
 const calls=[],s=session(async(_,{body})=>{calls.push(body.p_action);return {ok:true}})
 assert.equal(s.canRestoreOwnerPanel('owner','reload'),false)
 s.ownerPanelRemember('owner')
 assert.equal(s.canRestoreOwnerPanel('owner','reload'),true)
 assert.equal(s.canRestoreOwnerPanel('other','reload'),false)
 assert.equal(s.canRestoreOwnerPanel('owner','navigate'),false)
 assert.equal(s.canRestoreOwnerPanel('owner','back_forward'),false)
 assert.deepEqual([...s.storage.values()],['owner'])
 const locked=s.lockOwnerPanel()
 assert.equal(s.canRestoreOwnerPanel('owner','reload'),false)
 assert.deepEqual(s.events,['owner-panel-lock'])
 await locked;assert.deepEqual(calls,['lock'])
})
test('a slow exit revocation cannot arrive after a subsequent unlock',async()=>{
 const calls=[];let finish
 const s=session(async(_,{body})=>{calls.push(body.p_action);if(body.p_action==='lock')await new Promise(r=>finish=r);return {ok:true,unlocked:body.p_action==='unlock'}})
 const lock=s.lockOwnerPanel(),unlock=s.ownerPinAction('unlock','fixture')
 await new Promise(r=>setImmediate(r));assert.deepEqual(calls,['lock'])
 finish();await Promise.all([lock,unlock]);assert.deepEqual(calls,['lock','unlock'])
})
test('a failed PIN request does not poison later verification or persist a PIN',async()=>{
 let attempt=0;const s=session(async()=>++attempt===1?{ok:false,error:'Rejected fixture'}:{ok:true,unlocked:true})
 await assert.rejects(s.ownerPinAction('unlock','fixture'),/Rejected fixture/)
 assert.equal((await s.ownerPinAction('unlock','second-fixture')).unlocked,true)
 assert.equal(s.storage.size,0)
})
