import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
import ts from 'typescript'
import * as policy from '../src/lib/publicMetricPolicy.ts'
import {publicMetricTotals} from '../src/lib/publicMetricReport.ts'
test('only clean public pages can emit aggregate events; private paths, queries and hashes are excluded',()=>{
 assert.equal(policy.publicMetricPage('production','/','',''),'landing')
 assert.equal(policy.publicMetricPage('production','/loja','','#cardapio'),'menu')
 for(const path of ['/gestao','/login','/painel-de-controle','/cliente','/checkout','/config'])assert.equal(policy.publicMetricPage('production',path,'',''),null)
 assert.equal(policy.publicMetricPage('gestao','/','',''),null)
 assert.equal(policy.publicMetricPage('production','/','?phone=private',''),null)
 assert.equal(policy.publicMetricPage('production','/','','#access_token=private'),null)
 assert.throws(()=>policy.publicMetricPayload('landing','arbitrary-event'))
 assert.deepEqual(policy.publicMetricPayload('landing','menu_click'),{p_page:'landing',p_event:'menu_click'})
})
const source=ts.transpileModule(readFileSync(new URL('../src/lib/publicMetrics.ts',import.meta.url),'utf8').replaceAll('import.meta.env','ENV'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText
function runtime(options={}){
 const calls=[],removed=[],cookies=[],legacy=[]
 const context={exports:{},ENV:{MODE:'production'},location:{pathname:'/',search:'',hash:'',hostname:'example.invalid'},navigator:{},document:{visibilityState:'visible',getElementById:()=>({remove:()=>removed.push('script')}),set cookie(v){cookies.push(v)}},window:{clarity:(...args)=>legacy.push(args)},localStorage:{removeItem:k=>removed.push(k)},require:name=>name.includes('publicMetricPolicy')?policy:{__esModule:true,default:{send:async(path,opts)=>{calls.push({path,body:opts.body});if(options.reject)throw Error('fixture offline');return true}}},...options.context}
 vm.runInNewContext(source,context);context.exports.setPublicMetricsEnabled(true)
 return {...context.exports,context,calls,removed,cookies,legacy}
}
test('counter payload has only allowlisted labels, deduplicates in memory and never retries failures',async()=>{
 const r=runtime({reject:true});r.recordPublicMetric('page_view');r.recordPublicMetric('page_view');r.recordPublicMetric('order_start')
 await new Promise(resolve=>setImmediate(resolve));assert.equal(r.calls.length,2)
 assert.deepEqual(Object.keys(r.calls[0].body),['p_page','p_event']);assert.equal(r.calls[1].body.p_event,'order_start')
 assert.equal(r.cookies.length,0);assert.equal(r.removed.length,0)
})
test('pause, checkout guard, admin pages, hidden pages, DNT and GPC suppress measurement',()=>{
 const a=runtime();a.setPublicMetricsEnabled(false);a.recordPublicMetric('page_view');assert.equal(a.calls.length,0)
 const b=runtime();b.protectPublicMetricPrivateArea();b.recordPublicMetric('order_start');assert.equal(b.calls.length,0)
 for(const context of [{ENV:{MODE:'gestao'}},{navigator:{doNotTrack:'1'}},{navigator:{globalPrivacyControl:true}},{document:{visibilityState:'hidden'}}]){const r=runtime({context});r.recordPublicMetric('page_view');assert.equal(r.calls.length,0)}
})
test('Clarity retirement only clears legacy artifacts and sends stop; no recorder or script is created',()=>{
 const r=runtime();r.retireClarity();assert.ok(r.removed.includes('loyolas_optional_analytics_v1'));assert.ok(r.removed.includes('script'));assert.equal(r.legacy.at(-1)[0],'stop');assert.equal(r.cookies.length,4);assert.ok(r.cookies.every(v=>v.includes('Max-Age=0')))
})
test('reports sum separate aggregate counts, ignore malformed amounts and do not invent unique users or a conversion rate',()=>{
 const r=publicMetricTotals([{day:'2026-11-27',page:'landing',event:'page_view',count:10},{day:'2026-11-27',page:'menu',event:'page_view',count:3},{day:'2026-11-27',page:'menu',event:'menu_view',count:2},{day:'2026-11-27',page:'landing',event:'order_start',count:1},{day:'2026-11-27',page:'landing',event:'menu_click',count:4},{day:'2026-11-27',page:'landing',event:'order_start',count:NaN}])
 assert.deepEqual(r,{landing:10,menuViews:2,menuClicks:4,orderStarts:1})
})
