import test from 'node:test'
import assert from 'node:assert/strict'
import {makeHandler} from '../supabase/functions/analytics-connector/handler.mjs'
import {fixture,makeProtector,analyticsOrigin} from '../supabase/functions/analytics-connector/connector.mjs'
import {randomBytes} from 'node:crypto'

const tenants = ['10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002']
const dest = ['a'.repeat(32),'b'.repeat(32)]
const prod = ['c'.repeat(32),'d'.repeat(32)]
const origin = 'https://analytics.test'

function harness(fetcher) {
 const state = new Map()
 const busy = new Set()
 const env = {testTenants:tenants.join(','),key:randomBytes(32).toString('base64url'),analyticsUrl:origin,browserOrigins:'https://gestor.test'}
 const storage = {
  authenticate: token=>['owner0','owner1','cashier'].includes(token)?token:null,
  isOwner:(actor,tenant)=>actor==='owner'+tenants.indexOf(tenant),
  get:tenant=>state.get(tenant),
  acquire(tenant){
   if (busy.has(tenant)) return null
   busy.add(tenant)
   return {row:state.get(tenant)??{},save(patch){const next={...state.get(tenant),...patch};state.set(tenant,next);return next},
    release:async()=>{busy.delete(tenant)}}
  },
 }
 const handler = makeHandler({env,storage,fetcher})
 async function act(action,index=0,data={},actor='owner'+index,tenantId=tenants[index]){
  const response=await handler(new Request('https://gestor.test/functions/v1/analytics-connector',{method:'POST',
   headers:{Authorization:'Bearer '+actor,Origin:'https://gestor.test'},body:JSON.stringify({action,tenantId,...data})}))
  return {status:response.status,body:await response.json()}
 }
 return {act,state,env}
}

test('Tenant authorization on every action, protected state and ordered idempotent test delivery',async()=>{
 const calls=[]
 const token='NXW1-'+'z'.repeat(43)
 let sent=0
 const {act,state,env}=harness(async(url,options)=>{
  assert.equal(options.redirect,'error')
  const body=JSON.parse(options.body)
  if(url.endsWith('/claim')) return Response.json({token,connection_id:'a'.repeat(32)})
  assert.equal(options.headers.Authorization,'Bearer '+token)
  calls.push(body)
  return Response.json({inserted:sent++<2?1:0,duplicates:sent<=2?0:1})
 })
 for(const action of ['status','generate','claim','test','disconnect']){
  assert.equal((await act(action,0,{},'cashier')).status,403)
  assert.equal((await act(action,0,{},'owner1')).status,403)
 }
 assert.equal((await act('status',0,{},'invalid')).status,401)
 assert.equal((await act('generate',0,{},'owner0','f'.repeat(36))).status,403)
 const {body:{code}}=await act('generate')
 assert.match(code,/^NEXO1-[A-Za-z0-9_-]{43}$/)
 assert.ok(!JSON.stringify(state.get(tenants[0])).includes(code))
 assert.equal((await act('status',1)).body.state,'disconnected')
 assert.equal((await act('status')).body.code,undefined)
 const {body:connected}=await act('claim')
 assert.equal(connected.state,'connected')
 assert.ok(!JSON.stringify(connected).includes(token))
 const saved=state.get(tenants[0])
 assert.equal(saved.code_box,null)
 assert.ok(!JSON.stringify(saved).includes(token))
 await assert.rejects(()=>makeProtector(env.key).open(saved.token_box,tenants[1],'token'))
 const testData={companyId:dest[0],productId:prod[0]}
 assert.equal((await act('test',0,testData)).body.counts.events.inserted,1)
 assert.equal((await act('test',0,testData)).body.counts.events.duplicates,1)
 assert.deepEqual(calls.map(x=>x.kind),['orders','events','orders','events'])
 assert.deepEqual(calls.slice(0,2),calls.slice(2))
 assert.equal(calls[1].records[0].order_external_id,calls[0].records[0].external_id)
 assert.equal((await act('disconnect')).body.revokeRemotely,true)
 assert.equal(state.get(tenants[0]).token_box,null)
 assert.equal((await act('test',0,testData)).status,409)
})

test('Rejects unsafe origin configuration and leaves last accepted sync unchanged on refusal',async()=>{
 for(const invalid of ['http://analytics.test','https://analytics.test/a','https://u@analytics.test','https://analytics.test/']){
  assert.throws(()=>analyticsOrigin(invalid))
 }
 let deny=false
 const {act}=harness(async(url)=>{
  if(url.endsWith('/claim')) return deny?Response.json({error:'private payload'},{status:403}):
   Response.json({token:'NXW1-'+'z'.repeat(43),connection_id:'a'.repeat(32)})
  return deny?Response.json({error:'private payload'},{status:422}):Response.json({inserted:1,duplicates:0})
 })
 await act('generate')
 deny=true
 const refused=(await act('claim')).body
 assert.equal(refused.state,'error')
 assert.equal(refused.hasPendingCode,true)
 assert.ok(!JSON.stringify(refused).includes('private payload'))
 deny=false
 await act('claim')
 const payload={companyId:dest[0],productId:prod[0]}
 const ok=(await act('test',0,payload)).body
 deny=true
 const error=(await act('test',0,payload)).body
 assert.equal(error.state,'error')
 assert.equal(error.lastSync,ok.lastSync)
 assert.equal(error.hasConnection,true)
 assert.notEqual(fixture(tenants[0],dest[0],prod[0]).order.external_id,fixture(tenants[1],dest[1],prod[1]).order.external_id)
})

const localAnalytics = process.env.ANALYTICS_LOCAL_TEST_URL
test('Real Analytics HTTP contract with two fictitious companies', {skip:!localAnalytics},async()=>{
 const local = new URL(localAnalytics)
 assert.equal(local.hostname,'127.0.0.1')
 const network = (path,body,headers={})=>fetch(local.origin+path,{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(body)})
 const setup = await network('/api/setup',{email:'gestor-qa@example.invalid',password:randomBytes(6).toString('base64url')})
 assert.equal(setup.status,200)
 const cookie = setup.headers.get('set-cookie').split(';')[0]
 const admin = {Cookie:cookie,'X-CSRF-Token':(await setup.json()).csrf}
 // Build this fixture through the real admin API; never depend on a pre-seeded database.
 for(let i=0;i<2;i++){
  const company=await network('/api/save',{table:'companies',data:{name:'HTTP QA '+i,city:'Teste',segment:'Food',active:'Ativa'}},admin)
  assert.equal(company.status,200);dest[i]=(await company.json()).id
  const product=await network('/api/save',{table:'products',data:{company_id:dest[i],name:'Produto QA '+i,category:'Teste',price_cents:1250}},admin)
  assert.equal(product.status,200);prod[i]=(await product.json()).id
 }
 const seenTokens=[]
 const {act}=harness(async(url,options)=>{
  const response=await fetch(local.origin+new URL(url).pathname,options)
  if(url.endsWith('/claim')&&response.ok) seenTokens.push((await response.clone().json()).token)
  return response
 })
 const register=(code,index)=>network('/api/connections/register',{code,company_id:dest[index],label:'Gestor QA '+index},admin)
 const ingest=(index,kind,record)=>network('/api/connections/ingest',{kind,records:[record]},{
  Authorization:'Bearer '+seenTokens[index]})
 const id = []
 assert.equal((await network('/api/connections/claim',{code:'wrong'})).status,403)
 for(let i=0;i<2;i++){
  const {body:{code}}=await act('generate',i)
  assert.equal((await act('claim',i)).body.state,'error')
  const result=await register(code,i)
  assert.equal(result.status,201)
  const authorized=await result.json()
  assert.equal(authorized.expires_in,900)
  id.push(authorized.id)
  assert.equal((await act('claim',i)).body.state,'connected')
  assert.equal((await network('/api/connections/claim',{code})).status,403)
  const {order,event}=fixture(tenants[i],dest[i],prod[i])
  assert.equal((await ingest(i,'events',event)).status,422)
  const data={companyId:dest[i],productId:prod[i]}
  const first=(await act('test',i,data)).body
  assert.equal(first.state,'connected',JSON.stringify(first))
  assert.deepEqual(first.counts,{orders:{inserted:1,duplicates:0},events:{inserted:1,duplicates:0}})
  assert.deepEqual((await act('test',i,data)).body.counts,{orders:{inserted:0,duplicates:1},events:{inserted:0,duplicates:1}})
  assert.equal((await ingest(i,'orders',{...order,city:'Divergência'})).status,422)
  assert.equal((await ingest(i,'orders',{...order,company_id:dest[1-i]})).status,403)
  assert.equal((await ingest(i,'orders',{...order,items:[{...order.items[0],product_id:prod[1-i]}]})).status,422)
  assert.equal((await network('/api/connections/ingest',{kind:'orders',records:Array(501).fill(order)},{
   Authorization:'Bearer '+seenTokens[i]})).status,422)
 }
 assert.equal((await network('/api/connections/revoke',{id:id[0]},admin)).status,200)
 const failed=(await act('test',0,{companyId:dest[0],productId:prod[0]})).body
 assert.equal(failed.state,'error')
 assert.ok(failed.lastSync)
 assert.equal((await act('status',1)).body.state,'connected')
 assert.equal((await act('disconnect',0)).body.hasConnection,false)
 const {body:{code:expiring}}=await act('generate')
 assert.equal((await register(expiring,0)).status,201)
 // The isolated test runner moves the issued code past its expiry without sleeping 15 minutes.
 const {spawnSync}=await import('node:child_process')
 const expired=spawnSync('python3',['-c',
  'import os,sqlite3; c=sqlite3.connect(os.environ["ANALYTICS_LOCAL_TEST_DB"]); c.execute("update company_connections set expires_at=0 where activated_at is null"); c.commit()'])
 assert.equal(expired.status,0)
 assert.equal((await act('claim')).body.state,'error')
})

test('Published setup can generate codes while claim and synthetic sends remain unavailable',async()=>{
 const tenant=tenants[0]
 let row={}
 let outbound=0
 const handler=makeHandler({env:{key:randomBytes(32).toString('base64url')},storage:{
  authenticate:token=>token==='owner'?token:null,
  isOwner:(actor,id)=>actor==='owner'&&id===tenant,
  get:()=>row,acquire:()=>({row,save:patch=>(row={...row,...patch}),release:async()=>{}}),
 },fetcher:async()=>{outbound++;throw Error('No remote calls expected')}})
 const call=async(action,id=tenant,actor='owner')=>{
  const res=await handler(new Request('https://gestor.test/connect',{method:'POST',headers:{Authorization:'Bearer '+actor},body:JSON.stringify({tenantId:id,action})}))
  return {status:res.status,body:await res.json()}
 }
 assert.equal((await call('status')).body.pairingReady,false)
 assert.equal((await call('generate',tenants[1])).status,403)
 assert.equal((await call('generate',tenant,'invalid')).status,401)
 const generated=await call('generate')
 assert.match(generated.body.code,/^NEXO1-[A-Za-z0-9_-]{43}$/)
 assert.ok(!row.code_box.includes(generated.body.code))
 assert.equal((await call('status')).body.code,undefined)
 assert.equal((await call('claim')).status,503)
 assert.equal((await call('test')).status,403)
 assert.equal(outbound,0)
 assert.equal((await call('disconnect')).body.state,'disconnected')
})

