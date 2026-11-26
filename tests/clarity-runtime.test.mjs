import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
import ts from 'typescript'
import * as policy from '../src/lib/clarityPolicy.ts'
const original=readFileSync(new URL('../src/lib/clarityRuntime.ts',import.meta.url),'utf8')
const source=ts.transpileModule(original.replaceAll('import.meta.env','ENV'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText
function runtime(){
 const nodes=new Map(),masks=new Map(),cookies=[],storage=new Map()
 const window={dispatchEvent:()=>{}}
 const document={documentElement:{setAttribute:(k,v)=>masks.set(k,v)},head:{appendChild:node=>nodes.set(node.id,node)},createElement:()=>({remove(){nodes.delete(this.id)}}),getElementById:id=>nodes.get(id),set cookie(v){cookies.push(v)}}
 const context={exports:{},ENV:{MODE:'production'},require:name=>{assert.equal(name,'./clarityPolicy');return policy},window,document,location:{pathname:'/',search:'',hash:'',hostname:'example.com'},Event,localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)}}
 vm.runInNewContext(source,context)
 return {...context.exports,window,nodes,masks,cookies}
}
test('Clarity masks before loading, denies advertising, stops and cannot restart in the same document',()=>{
 const r=runtime();r.startClarity('zjor4kqw2z')
 assert.equal(r.masks.get('data-clarity-mask'),'true')
 assert.equal(r.nodes.size,1)
 assert.equal(r.nodes.get('loyola-clarity-script').src,'https://www.clarity.ms/tag/zjor4kqw2z')
 assert.equal(r.window.clarity.q[0][1].ad_Storage,'denied')
 r.protectClarityPrivateArea();assert.equal(r.nodes.size,0)
 assert.equal(r.window.clarity.q.at(-1)[0],'stop')
 r.startClarity('zjor4kqw2z');assert.equal(r.nodes.size,0)
 assert.ok(r.cookies.some(v=>v.startsWith('_clck=')))
})
test('private area blocks initial injection and a late-loading tag is stopped again',()=>{
 const blocked=runtime();blocked.protectClarityPrivateArea();blocked.startClarity('zjor4kqw2z');assert.equal(blocked.nodes.size,0)
 const r=runtime();r.startClarity('zjor4kqw2z');const tag=r.nodes.get('loyola-clarity-script');r.stopClarity()
 const calls=[];r.window.clarity=(...args)=>calls.push(args);tag.onload();assert.equal(calls.at(-1)[0],'stop')
})
