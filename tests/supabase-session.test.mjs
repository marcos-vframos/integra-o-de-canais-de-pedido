import {operationMetric} from '../src/lib/operationMetric.ts'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import ts from 'typescript'

const original = readFileSync(new URL('../src/lib/supabase/compat.ts', import.meta.url), 'utf8')
const source = ts.transpileModule(original.replaceAll('import.meta.env', 'ENV'), {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
}).outputText
const expired = () => ({access_token:'old',refresh_token:'refresh',expires_at:1,user:{id:'operator',role:'owner'}})
function adapter(saved, handler, overrides = {}) {
  const store = new Map(saved ? [['loyolas_supabase_auth_v1',JSON.stringify(saved)]] : [])
  const calls=[]
  const context = {exports:{}, ENV:{VITE_SUPABASE_PUBLISHABLE_KEY:'sb_publishable_test'},
    localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},
    URLSearchParams, File, FormData, crypto, AbortSignal, setInterval, clearInterval, performance,
    require:name=>{if(name==='../operationMetric')return {operationMetric};throw Error('Unexpected test dependency')},
    fetch:async(url,opts)=>{ calls.push({url,opts}); return handler(url,opts) },
    ...overrides,
  }
  vm.runInNewContext(source,context)
  return {pb:context.exports.default,...context.exports,calls,store}
}
const json = (body,status=200) => new Response(JSON.stringify(body),{status})
const renewed = () => json({access_token:'new',refresh_token:'rotated',expires_in:3600,user:{id:'operator'}})

test('a configured backend never enables the administrative demo bypass',()=>{
 const real=adapter(null,()=>json([]),{ENV:{MODE:'gestao',VITE_GESTAO_DEMO:'true',VITE_SUPABASE_PUBLISHABLE_KEY:'sb_publishable_test'}})
 assert.equal(real.backendConfigured,true);assert.equal(real.demoGestaoMode,false)
 const isolated=adapter(null,()=>json([]),{ENV:{MODE:'gestao',VITE_GESTAO_DEMO:'true',VITE_SUPABASE_PUBLISHABLE_KEY:''}})
 assert.equal(isolated.backendConfigured,false);assert.equal(isolated.demoGestaoMode,true)
})

test('expired session survives reload and concurrent writes refresh once',async()=>{
  let refreshes=0
  const a=adapter(expired(),async(url,opts)=>{
    if(url.includes('grant_type=refresh_token')) {refreshes++; await new Promise(r=>setTimeout(r,10)); return renewed()}
    assert.equal(opts.headers.Authorization,'Bearer new')
    return json([{id:'campaign',tenant_id:'tenant'}])
  })
  assert.equal(a.pb.authStore.hasSession,true)
  await Promise.all([a.pb.collection('seasonal_campaigns').update('campaign',{active:true}),a.pb.collection('landing_content').update('gallery',{data:{images:['one']}})])
  assert.equal(refreshes,1)
  assert.equal(a.pb.authStore.isValid,true)
  assert.equal(JSON.parse(a.store.get('loyolas_supabase_auth_v1')).refresh_token,'rotated')
})

test('private table is resolved after renewing expired operator session',async()=>{
  const a=adapter(expired(),async(url)=>url.includes('refresh_token')?renewed():json([]))
  await a.pb.collection('settings').getFullList()
  assert.ok(a.calls.at(-1).url.includes('/rest/v1/settings?'))
  assert.ok(!a.calls.at(-1).url.includes('storefront_settings'))
})

test('anonymous campaign writes and image uploads remain blocked',async()=>{
  const a=adapter(null,()=>{throw Error('Unexpected network write')})
  await assert.rejects(a.pb.collection('seasonal_campaigns').create({title:'test'}),/Entre no Gestor/)
  await assert.rejects(a.uploadLandingGalleryImage(new File(['x'],'test.png',{type:'image/png'})),/Entre no Gestor/)
  assert.equal(a.calls.length,0)
})

test('revoked refresh token clears session and prevents writes',async()=>{
  const a=adapter(expired(),()=>json({message:'revoked'},400))
  await assert.rejects(a.pb.collection('landing_content').update('gallery',{data:{}}),/revoked/)
  assert.equal(a.pb.authStore.hasSession,false)
  assert.equal(a.calls.length,1)
})

test('network failure preserves refresh token for a later retry',async()=>{
  const a=adapter(expired(),()=>{throw Error('offline')})
  await assert.rejects(a.ensureOperatorSession(),/conectar/)
  assert.equal(a.pb.authStore.hasSession,true)
})

test('logout during refresh cannot restore operator session',async()=>{
  let release
  const a=adapter(expired(),()=>new Promise(r=>{release=()=>r(renewed())}))
  const pending=a.ensureOperatorSession()
  a.pb.authStore.clear()
  release()
  await assert.rejects(pending,/Entre no Gestor/)
  assert.equal(a.pb.authStore.hasSession,false)
})

test('login without active tenant membership is denied and session removed',async()=>{
  const a=adapter(null,async(url)=>url.includes('grant_type=password')?renewed():url.includes('/auth/v1/user')?json({id:'operator'}):json([]))
  await assert.rejects(a.pb.collection('users').authWithPassword('operator@example.test','test'),/sem autorização/)
  assert.equal(a.pb.authStore.hasSession,false)
})

test('nine images upload through authenticated storage with unique paths',async()=>{
  const a=adapter({...expired(),expires_at:Date.now()/1000+3600},async(url,opts)=>{
    assert.ok(url.includes('/storage/v1/object/loyolas-public-media/'))
    assert.equal(opts.headers.Authorization,'Bearer old')
    return json({Key:'uploaded'})
  })
  const urls=await Promise.all(Array.from({length:9},(_,i)=>a.uploadLandingGalleryImage(new File(['image'],`${i}.png`,{type:'image/png'}))))
  assert.equal(new Set(urls).size,9)
  assert.equal(a.calls.length,9)
})


test('campaign creation sends null for optional empty FormData dates',async()=>{
  const a=adapter({...expired(),expires_at:Date.now()/1000+3600},async(_url,opts)=>{
    const body=JSON.parse(opts.body)
    assert.equal(body.start_date,null)
    assert.equal(body.end_date,null)
    return json([{id:'new-campaign',...body}])
  })
  const data=new FormData()
  data.append('title','Campanha sem prazo')
  data.append('startDate','')
  data.append('endDate','   ')
  await a.pb.collection('seasonal_campaigns').create(data)
  assert.equal(a.calls.length,1)
})

test('campaign update can remove dates and preserves a valid UTC timestamp',async()=>{
  const a=adapter({...expired(),expires_at:Date.now()/1000+3600},async(_url,opts)=>{
    const body=JSON.parse(opts.body)
    assert.equal(body.start_date,'2026-10-31T22:30:00.000Z')
    assert.equal(body.end_date,null)
    return json([{id:'campaign',...body}])
  })
  await a.pb.collection('seasonal_campaigns').update('campaign',{startDate:'2026-10-31T19:30:00-03:00',endDate:''})
})

test('invalid campaign dates are rejected before contacting the database',async()=>{
  const a=adapter({...expired(),expires_at:Date.now()/1000+3600},()=>{throw Error('Unexpected write')})
  await assert.rejects(a.pb.collection('seasonal_campaigns').create({title:'Invalid',startDate:'invalid'}),/data válida/)
  assert.equal(a.calls.length,0)
})


test('campaign activation and deactivation survive independent reads without changing its content',async()=>{
  let stored={id:'campaign',title:'Black do Loyola',active:false,start_date:null,end_date:null,offer:{},description:'Original'}
  const server=async(_url,opts)=>{
    if(opts.method==='PATCH') {
      const body=JSON.parse(opts.body)
      assert.deepEqual(Object.keys(body).sort(),['active','tenant_id'])
      stored={...stored,...body}
    }
    return json([stored])
  }
  const session={...expired(),expires_at:Date.now()/1000+3600}
  const operator=adapter(session,server)
  for(const active of [true,false]) {
    await operator.pb.collection('seasonal_campaigns').update('campaign',{active})
    const reloaded=await adapter(session,server).pb.collection('seasonal_campaigns').getOne('campaign')
    assert.equal(reloaded.active,active)
    assert.equal(reloaded.description,'Original')
    assert.equal(reloaded.startDate,null)
    assert.equal(reloaded.endDate,null)
  }
})

test('campaign subscription refreshes every three seconds and on return to a visible tab',async()=>{
  const window=new EventTarget()
  const document=Object.assign(new EventTarget(),{visibilityState:'visible'})
  let timer,period,cleared=false,notifications=0
  const a=adapter(null,()=>json([]),{
    window,document,setInterval:(fn,ms)=>{timer=fn;period=ms;return 42},clearInterval:id=>{assert.equal(id,42);cleared=true},
  })
  const unsubscribe=await a.pb.collection('seasonal_campaigns').subscribe('*',()=>{notifications++})
  assert.equal(period,3000)
  timer()
  window.dispatchEvent(new Event('focus'))
  assert.equal(notifications,2)
  document.visibilityState='hidden'
  timer()
  assert.equal(notifications,2)
  document.visibilityState='visible'
  document.dispatchEvent(new Event('visibilitychange'))
  assert.equal(notifications,3)
  await unsubscribe()
  timer()
  window.dispatchEvent(new Event('focus'))
  document.dispatchEvent(new Event('visibilitychange'))
  assert.equal(notifications,3)
  assert.equal(cleared,true)
})

test('a server-rejected access token renews and retries a write exactly once',async()=>{
 const a=adapter({...expired(),expires_at:Date.now()/1000+3600},async(url,opts)=>{
  if(url.includes('grant_type=refresh_token'))return renewed()
  if(opts.headers.Authorization==='Bearer old')return json({message:'JWT expired'},401)
  return json([{id:'item',name:'Persistido'}])
 })
 const saved=await a.pb.collection('menu').update('item',{name:'Persistido'})
 assert.equal(saved.name,'Persistido')
 assert.equal(a.calls.filter(c=>c.opts.method==='PATCH').length,2)
 assert.equal(a.calls.filter(c=>c.url.includes('refresh_token')).length,1)
})
test('refresh adopts a token rotated by another tab and an explicit storage logout',async()=>{
 const window=new EventTarget()
 const a=adapter(expired(),async()=>{throw Error('Old refresh token must not be used')},{window})
 a.store.set('loyolas_supabase_auth_v1',JSON.stringify({...expired(),access_token:'other-tab',refresh_token:'other-refresh',expires_at:Date.now()/1000+3600}))
 await a.ensureOperatorSession()
 assert.equal(a.pb.authStore.token,'other-tab')
 assert.equal(a.calls.length,0)
 a.store.delete('loyolas_supabase_auth_v1')
 const event=new Event('storage');Object.defineProperty(event,'key',{value:'loyolas_supabase_auth_v1'});window.dispatchEvent(event)
 assert.equal(a.pb.authStore.hasSession,false)
})
test('unconfirmed creation cannot report a successful save',async()=>{
 const a=adapter({...expired(),expires_at:Date.now()/1000+3600},async()=>json([]))
 await assert.rejects(a.pb.collection('menu').create({name:'Unconfirmed'}),/não confirmou a criação/)
})
test('failed refresh response cannot erase a newer session stored by another tab',async()=>{
 let a
 a=adapter(expired(),async()=>{
  a.store.set('loyolas_supabase_auth_v1',JSON.stringify({...expired(),access_token:'replacement',refresh_token:'replacement-refresh',expires_at:Date.now()/1000+3600}))
  return json({message:'old token already used'},400)
 })
 await a.ensureOperatorSession()
 assert.equal(a.pb.authStore.token,'replacement')
 assert.equal(a.pb.authStore.hasSession,true)
})
test('Web Locks serialize renewal across independent tabs sharing browser storage',async()=>{
 const shared=new Map([['loyolas_supabase_auth_v1',JSON.stringify(expired())]])
 const localStorage={getItem:k=>shared.get(k),setItem:(k,v)=>shared.set(k,v),removeItem:k=>shared.delete(k)}
 let tail=Promise.resolve(),refreshes=0
 const navigator={locks:{request:(_name,fn)=>{const task=tail.then(fn);tail=task.catch(()=>{});return task}}}
 const handler=async(url)=>{assert.ok(url.includes('refresh_token'));refreshes++;await new Promise(r=>setTimeout(r,5));return renewed()}
 const first=adapter(null,handler,{localStorage,navigator}),second=adapter(null,handler,{localStorage,navigator})
 await Promise.all([first.ensureOperatorSession(),second.ensureOperatorSession()])
 assert.equal(refreshes,1)
 assert.equal(first.pb.authStore.token,'new')
 assert.equal(second.pb.authStore.token,'new')
})

test('full lists paginate beyond the API row limit with deterministic ordering',async()=>{
 const a=adapter(null,async(url)=>{const q=new URL(url).searchParams,offset=Number(q.get('offset'));assert.equal(q.get('limit'),'500');assert.ok(q.get('order').endsWith('id.asc'));return json(Array.from({length:offset<1000?500:1},(_,i)=>({id:String(offset+i)})))})
 const records=await a.pb.collection('orders').getFullList({sort:'-created'})
 assert.equal(records.length,1001);assert.equal(records.at(-1).id,'1000');assert.equal(a.calls.length,3)
})
test('identical concurrent reads share the request without caching future reads',async()=>{
 let release
 const a=adapter(null,()=>new Promise(r=>{release=()=>r(json([{id:'x'}]))}))
 const first=a.pb.collection('menu').getFullList(),second=a.pb.collection('menu').getFullList()
 await new Promise(r=>setTimeout(r,0));assert.equal(a.calls.length,1);release();await Promise.all([first,second])
 const third=a.pb.collection('menu').getFullList();await new Promise(r=>setTimeout(r,0));assert.equal(a.calls.length,2);release();await third
})
test('counter checkout refreshes an expired operator token before sending the stable request ID',async()=>{
 const a=adapter(expired(),async(url,opts)=>{
  if(url.includes('refresh_token'))return renewed()
  assert.equal(opts.headers.Authorization,'Bearer new');assert.equal(JSON.parse(opts.body).clientRequestId,'ord-stable-request-123456789');return json({success:true,order:{id:'confirmed'}})
 })
 const r=await a.pb.send('/backend/v1/orders/finalize',{body:{origin:'balcao',clientRequestId:'ord-stable-request-123456789'}})
 assert.equal(r.order.id,'confirmed');assert.equal(a.calls.length,2)
})
test('order status uses the authorized operating RPC while direct financial overwrites stay server-validated',async()=>{
 const a=adapter({...expired(),expires_at:Date.now()/1000+3600},async(url,opts)=>{
  assert.ok(url.includes('/rpc/manage_store_operation'));const p=JSON.parse(opts.body);assert.equal(p.p_action,'order_status');assert.equal(p.p_id,'sale');return json({id:'sale',status:'aceito'})
 })
 assert.equal((await a.pb.collection('orders').update('sale',{status:'aceito'})).status,'aceito')
})
test('password recovery uses only the verified recovery bearer token and clears the URL afterward',async()=>{
 let cleaned=false
 const window={location:{hash:'#type=recovery&access_token=recovery-token',pathname:'/reset-password'},history:{replaceState:()=>{cleaned=true}},addEventListener:()=>{}}
 const a=adapter(null,async(url,opts)=>{assert.ok(url.endsWith('/auth/v1/user'));assert.equal(opts.headers.Authorization,'Bearer recovery-token');assert.equal(opts.method,'PUT');return json({id:'operator'})},{window})
 await a.pb.collection('users').confirmPasswordReset('','new-password','new-password')
 assert.equal(cleaned,true);assert.equal(a.pb.authStore.hasSession,false)
})

test('courier reassignment sends explicit nulls and the expected previous ID to the authorized RPC',async()=>{
 const a=adapter({...expired(),expires_at:Date.now()/1000+3600},async(url,opts)=>{
  assert.ok(url.includes('/rpc/manage_store_operation'))
  const p=JSON.parse(opts.body);assert.equal(p.p_action,'assign_courier');assert.equal(p.p_id,'order');assert.equal(p.p_payload.motoboyId,null);assert.equal(p.p_payload.expectedMotoboyId,'old-courier');return json({id:'order',motoboy_id:null,motoboy_name:null})
 })
 const r=await a.pb.send('/backend/v1/orders/assign-courier',{body:{orderId:'order',motoboyId:null,expectedMotoboyId:'old-courier'}})
 assert.equal(r.motoboy_id,null);assert.equal(r.motoboy_name,null)
 assert.equal(r.motoboyId,null);assert.equal(r.motoboyName,null)
})
test('courier daily-rate alias persists without overwriting legacy per-delivery settings',async()=>{
 const a=adapter({...expired(),expires_at:Date.now()/1000+3600},async(_url,opts)=>{const data=JSON.parse(opts.body);assert.equal(data.daily_rate,40);assert.equal('fee_per_delivery' in data,false);return json([{id:'courier',daily_rate:40}])})
 const saved=await a.pb.collection('motoboys').update('courier',{dailyRate:40});assert.equal(saved.dailyRate,40)
})
test('dispatch response immediately exposes the confirmed courier, reporting date and actual freight',async()=>{
 const a=adapter({...expired(),expires_at:Date.now()/1000+3600},async(_url,opts)=>{
  const p=JSON.parse(opts.body);assert.equal(p.p_action,'order_status');assert.equal(p.p_payload.status,'pronto');assert.equal(p.p_payload.motoboyId,'courier');
  return json({id:'sale',status:'pronto',delivery_type:'entrega',motoboy_id:'courier',motoboy_name:'Courier',motoboy_assigned_at:'2026-10-23T12:00:00Z',created_at:'2026-10-01T12:00:00Z',delivery_fee:7,total:87})
 })
 const saved=await a.pb.collection('orders').update('sale',{status:'pronto',motoboyId:'courier'})
 assert.equal(saved.motoboyId,'courier');assert.equal(saved.motoboyAssignedAt,'2026-10-23T12:00:00Z');assert.equal(saved.created,'2026-10-01T12:00:00Z');assert.equal(saved.deliveryFee,7);assert.equal(saved.total,87)
})



test('telemetry failure cannot fail or repeat an accepted checkout and never sends order details',async()=>{
 const valid={...expired(),expires_at:Date.now()/1000+3600}
 const a=adapter(valid,(url)=>{if(url.includes('record_operation_metric'))throw Error('telemetry unavailable');return json({success:true,order:{id:'saved'}})})
 const result=await a.pb.send('/backend/v1/orders/finalize',{body:{customerName:'private name',customerAddress:'private address',integrationTest:true}})
 assert.equal(result.order.id,'saved')
 assert.equal(a.calls.filter(c=>c.url.includes('/functions/v1/finalize-order')).length,1)
 await new Promise(resolve=>setImmediate(resolve))
 const metric=a.calls.find(c=>c.url.includes('record_operation_metric'))
 assert.ok(metric)
 assert.equal(metric.opts.body.includes('private'),false)
 assert.equal(JSON.parse(metric.opts.body).p_test,true)
})
test('anonymous checkout and routing capability reads do not create operator telemetry',async()=>{
 const a=adapter(null,()=>json({success:true}))
 await a.pb.send('/backend/v1/orders/finalize',{body:{}})
 assert.equal(a.calls.some(c=>c.url.includes('record_operation_metric')),false)
 const b=adapter({...expired(),expires_at:Date.now()/1000+3600},()=>json({roadRouting:true}))
 await b.pb.send('/backend/v1/delivery/routes',{body:{action:'capabilities'}})
 assert.equal(b.calls.some(c=>c.url.includes('record_operation_metric')),false)
})

test('PIN recovery uses a fresh recovery bearer, never the cached operator session',async()=>{
 let cleaned=false
 const a=adapter({...expired(),expires_at:Date.now()/1000+3600},async(url,opts)=>{assert.equal(opts.headers.Authorization,'Bearer pin-recovery-token');assert.equal(JSON.parse(opts.body).p_action,'recover');return json({ok:true})},{window:{location:{hash:'#type=recovery&access_token=pin-recovery-token',pathname:'/reset-password'},history:{replaceState:()=>{cleaned=true}},addEventListener:()=>{}}})
 await a.resetOwnerPinByRecovery('8264');assert.equal(cleaned,true)
})
test('code recovery verifies the code before changing the password with the recovered identity',async()=>{
 const a=adapter(null,async(url,opts)=>{const b=JSON.parse(opts.body);if(url.includes('/auth/v1/verify')){assert.equal(b.type,'recovery');assert.equal(b.email,'owner@example.invalid');return json({access_token:'proof-token'})}assert.equal(opts.headers.Authorization,'Bearer proof-token');assert.equal(b.password,'new-long-password');return json({})})
 await a.resetOperatorPasswordByCode('owner@example.invalid','826435','new-long-password');assert.equal(a.calls.length,2)
})

test('public aggregate counter always uses anonymous auth, omits cookies/referrer and strips arbitrary fields',async()=>{
 const a=adapter({access_token:'operator-token',refresh_token:'refresh',expires_at:Date.now()/1000+3600,user:{id:'operator',role:'owner'}},async(url,opts)=>{
  assert.ok(url.endsWith('/record_public_metric'));assert.equal(opts.credentials,'omit');assert.equal(opts.referrerPolicy,'no-referrer');assert.notEqual(opts.headers.Authorization,'Bearer operator-token')
  const body=JSON.parse(opts.body);assert.deepEqual(Object.keys(body).sort(),['p_event','p_page','p_tenant']);return json(true)
 })
 await a.pb.send('/backend/v1/public-metrics/event',{body:{p_event:'menu_click',p_page:'landing',phone:'must-be-stripped',address:'must-be-stripped',customerToken:'must-be-stripped'}})
 assert.equal(a.calls.length,1)
})
