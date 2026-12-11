import http from 'node:http';
import {randomUUID,createHmac,timingSafeEqual} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {createStore,catalog} from './core.mjs';
import {createAI} from './ai-adapter.mjs';
import {loadCatalog} from './catalog-contract.mjs';
import {liveCatalog} from './supabase-lab.mjs';
const db=createStore(process.env.LAB_DB||'lab.sqlite');
const ai=createAI();
db.db.exec('CREATE TABLE IF NOT EXISTS demo_tokens(token TEXT PRIMARY KEY, created INTEGER); CREATE TABLE IF NOT EXISTS lab_quotes(token TEXT,customer TEXT,id TEXT PRIMARY KEY,code TEXT,qty INTEGER,total INTEGER,status TEXT)');
db.db.exec('CREATE TABLE IF NOT EXISTS lab_quote_items(id TEXT PRIMARY KEY,items TEXT NOT NULL)');
const durable=process.env.LAB_DURABLE==='yes';
if(durable&&(process.env.LAB_SUPABASE_URL!=='https://rychgdtnasghreajpldf.supabase.co'||!process.env.LAB_SUPABASE_ORDER_SECRET||!process.env.LAB_SUPABASE_KEY))throw Error('durable homologation configuration required');
async function snapshot(token,version,payload){
 const r=await fetch(process.env.LAB_SUPABASE_URL+'/rest/v1/rpc/ai_lab_snapshot',{method:'POST',headers:{apikey:process.env.LAB_SUPABASE_KEY,'Content-Type':'application/json'},body:JSON.stringify({p_secret:process.env.LAB_SUPABASE_ORDER_SECRET,p_token:token,p_version:version,p_payload:payload}),signal:AbortSignal.timeout(8000)});
 if(!r.ok)throw Error('snapshot unavailable');return r.json()
}
function dump(t){return {tokens:db.db.prepare('select * from demo_tokens where token=?').all(t),sessions:db.db.prepare('select * from sessions where tenant=?').all('demo-'+t),orders:db.db.prepare('select * from orders where tenant=?').all('demo-'+t),quotes:db.db.prepare('select * from lab_quotes where token=?').all(t),items:db.db.prepare('select i.* from lab_quote_items i join lab_quotes q on i.id=q.id where q.token=?').all(t)}}
function hydrate(t,p){db.db.exec('BEGIN IMMEDIATE');try{
 db.db.prepare('delete from lab_quote_items where id in (select id from lab_quotes where token=?)').run(t);
 for(const [table,key,val] of [['demo_tokens','token',t],['sessions','tenant','demo-'+t],['orders','tenant','demo-'+t],['lab_quotes','token',t]])db.db.prepare('delete from '+table+' where '+key+'=?').run(val);
 for(const [table,rows,cols] of [['demo_tokens',p.tokens,['token','created']],['sessions',p.sessions,['tenant','customer','data']],['orders',p.orders,['tenant','id','customer','data']],['lab_quotes',p.quotes,['token','customer','id','code','qty','total','status']],['lab_quote_items',p.items,['id','items']]])for(const row of rows)db.db.prepare('insert into '+table+' ('+cols.join(',')+') values ('+cols.map(()=>'?').join(',')+')').run(...cols.map(c=>row[c]));
 db.db.exec('COMMIT')}catch(e){db.db.exec('ROLLBACK');throw e}}
const centralUrl='https://awgqpfdfsyslpqpfzoul.supabase.co';
const centralKey=process.env.CENTRAL_AUTH_PUBLISHABLE_KEY;
const centralEmail=String(process.env.CENTRAL_OWNER_EMAIL||'').toLowerCase();
const centralTenant='8c0d61b8-7cf9-44e0-9e17-96832f3848b6';
const centralSessions=new Map();
async function centralAuthorized(token){
 if(!centralKey||!centralEmail||!token)return false;
 try{
 const headers={apikey:centralKey,Authorization:'Bearer '+token};
 const r=await fetch(centralUrl+'/auth/v1/user',{headers,signal:AbortSignal.timeout(8000)});
 if(!r.ok)return false;
 const user=await r.json();
 if(!user.id||user.email?.toLowerCase()!==centralEmail||!user.email_confirmed_at)return false;
 const q=new URLSearchParams({select:'role',tenant_id:'eq.'+centralTenant,user_id:'eq.'+user.id,active:'eq.true',role:'eq.owner',limit:'1'});
 const m=await fetch(centralUrl+'/rest/v1/tenant_memberships?'+q,{headers,signal:AbortSignal.timeout(8000)});
 if(!m.ok)return false;
 const roles=await m.json();return Array.isArray(roles)&&roles.some(x=>x.role==='owner');
 }catch{return false}
}
async function staffAuthorized(req){
 const token=String(req.headers['x-staff-token']||'');
 if(token.length<20||token.length>4096)return false;
 if(token.startsWith('loyid_')){const s=centralSessions.get(token);if(!s||s.expires<=Date.now()){centralSessions.delete(token);return false;}return centralAuthorized(s.access)}
 try{
 const r=await fetch(process.env.LAB_SUPABASE_URL+'/auth/v1/user',{headers:{apikey:process.env.LAB_SUPABASE_KEY,Authorization:'Bearer '+token},signal:AbortSignal.timeout(8000)});
 if(!r.ok)return false;const u=await r.json();return !!u.id&&u.app_metadata?.loyola_lab_staff===true;
 }catch{return false}
}
let serial=Promise.resolve();
async function handle(req,res){
 res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'");
 let persistenceToken='',version=0,hydrated=false;
 const json=async(code,v)=>{try{if(durable&&code>=200&&code<300&&persistenceToken){await snapshot(persistenceToken,version,dump(persistenceToken));}res.writeHead(code,{'Content-Type':'application/json'});res.end(JSON.stringify(v))}catch{res.writeHead(503,{'Content-Type':'application/json'});res.end(JSON.stringify({error:'persistent storage unavailable; retry'}))}};
 const u=new URL(req.url,'http://localhost');try{
 if(req.method==='GET'&&u.pathname==='/'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});return res.end(await readFile(new URL('./index.html',import.meta.url)))}
 if(req.method==='GET'&&u.pathname==='/catalogo-verificado'){const products=await liveCatalog();return json(200,{source:'Supabase homologacao',captured:'2026-12-09',availability:'lab-stock',orderAllowed:false,products})}
 if(req.method==='GET'&&u.pathname==='/health')return json(200,{environment:'homologacao',catalog:'ficticio',liveOrders:false,openaiEnabled:process.env.ENABLE_OPENAI_TEST==='yes',calls:ai.calls});
 if(req.method==='GET'&&u.pathname==='/webhook'){if(!process.env.META_VERIFY_TOKEN||u.searchParams.get('hub.mode')!=='subscribe'||u.searchParams.get('hub.verify_token')!==process.env.META_VERIFY_TOKEN)return json(403,{error:'forbidden'});return res.end(u.searchParams.get('hub.challenge')||'')}
 if(req.method!=='POST')return json(404,{error:'not found'});
 let chunks=[],n=0;for await(const chunk of req){n+=chunk.length;if(n>350000)return json(413,{error:'too large'});chunks.push(chunk)}const body=Buffer.concat(chunks);
 if(u.pathname==='/webhook'){if(!process.env.META_APP_SECRET)return json(503,{error:'not configured'});const expected=Buffer.from('sha256='+createHmac('sha256',process.env.META_APP_SECRET).update(body).digest('hex')),sig=Buffer.from(String(req.headers['x-hub-signature-256']||''));if(sig.length!==expected.length||!timingSafeEqual(sig,expected))return json(403,{error:'signature'});JSON.parse(body);return json(200,{received:true,processed:false})}
 const origin=req.headers.origin;if(origin&&new URL(origin).host!==req.headers.host)return json(403,{error:'origin'});
 if(durable){const t=String(req.headers.authorization||'').replace(/^Bearer /,'');if(/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(t)){const saved=await snapshot(t,null,null);version=saved.version;hydrate(t,saved.payload||{tokens:[],sessions:[],orders:[],quotes:[],items:[]});persistenceToken=t;}}
 if(u.pathname==='/session'){const prior=String(req.headers.authorization||'').replace(/^Bearer /,'');if(db.db.prepare('SELECT token FROM demo_tokens WHERE token=?').get(prior))return json(200,{token:prior,catalog});if(db.db.prepare('SELECT count(*) n FROM demo_tokens').get().n>=200)return json(429,{error:'demo capacity'});const token=randomUUID();persistenceToken=token;version=0;db.db.prepare('INSERT INTO demo_tokens VALUES(?,?)').run(token,Date.now());return json(201,{token,catalog})}
 const token=String(req.headers.authorization||'').replace(/^Bearer /,'');if(!/^[a-f0-9-]{36}$/.test(token)||!db.db.prepare('SELECT token FROM demo_tokens WHERE token=?').get(token))return json(401,{error:'session'});
 const data=JSON.parse(body);
 if(u.pathname==='/staff-login'&&durable){
 if(typeof data.email!=='string'||typeof data.password!=='string'||data.email.length>254||data.password.length>256)return json(400,{error:'invalid credentials'});
 const central=!!centralEmail&&data.email.trim().toLowerCase()===centralEmail;
 if(central&&!centralKey)return json(503,{error:'central authentication unavailable'});
 const r=await fetch((central?centralUrl:process.env.LAB_SUPABASE_URL)+'/auth/v1/token?grant_type=password',{method:'POST',headers:{apikey:central?centralKey:process.env.LAB_SUPABASE_KEY,'Content-Type':'application/json'},body:JSON.stringify({email:data.email.trim(),password:data.password}),signal:AbortSignal.timeout(8000)});
 if(!r.ok)return json(403,{error:'invalid credentials'});const u=await r.json();if(central?!await centralAuthorized(u.access_token):u.user?.app_metadata?.loyola_lab_staff!==true)return json(403,{error:'staff required'});if(central){for(const [k,s] of centralSessions)if(s.expires<=Date.now())centralSessions.delete(k);if(centralSessions.size>=100)return json(429,{error:'session capacity'});const ticket='loyid_'+randomUUID();centralSessions.set(ticket,{access:u.access_token,expires:Date.now()+Math.min(3600,Number(u.expires_in)||3600)*1000});return json(200,{accessToken:ticket});}return json(200,{accessToken:u.access_token});
 }
 if(!['a','b'].includes(data.customer))return json(400,{error:'customer'});
 if(u.pathname.startsWith('/lab-')){const st=db.get('demo-'+token,data.customer);if(st.paused||st.mode!=='assistido'||st.status==='humano')return json(409,{error:'assisted mode required'});}
 if(durable&&(['/lab-approve','/lab-advance','/lab-queue'].includes(u.pathname)||u.pathname==='/event'&&['approve','reject','mode','pause','configure','resume'].includes(data.event?.type))&&!await staffAuthorized(req))return json(403,{error:'staff authentication required'});
 if(u.pathname==='/lab-queue'||u.pathname==='/lab-advance'){
 const env=process.env;if(env.LAB_SUPABASE_URL!=='https://rychgdtnasghreajpldf.supabase.co'||!env.LAB_SUPABASE_ORDER_SECRET)return json(503,{error:'disabled'});
 const advance=u.pathname==='/lab-advance';const args={p_secret:env.LAB_SUPABASE_ORDER_SECRET,p_tenant:'demo-'+token};if(advance){args.p_id=String(data.id);args.p_expected=String(data.expected);}
 const r=await fetch(env.LAB_SUPABASE_URL+'/rest/v1/rpc/'+(advance?'ai_lab_advance':'ai_lab_queue'),{method:'POST',headers:{apikey:env.LAB_SUPABASE_KEY,'Content-Type':'application/json'},body:JSON.stringify(args),signal:AbortSignal.timeout(8000)});
 if(!r.ok)return json(409,{error:'queue operation rejected'});return json(200,await r.json());
 }
 if(u.pathname==='/lab-quote'){
 const products=await liveCatalog();const incoming=Array.isArray(data.items)?data.items:[{code:data.code,qty:data.qty}];if(!incoming.length||incoming.length>30)return json(400,{error:'invalid items'});
 const grouped=new Map();for(const i of incoming){if(!i||typeof i.code!=='string'||!Number.isInteger(i.qty)||i.qty<1||i.qty>10)return json(400,{error:'invalid item'});grouped.set(i.code,(grouped.get(i.code)||0)+i.qty)}
 const items=[...grouped].map(([code,qty])=>({code,qty,p:products.find(x=>x.code===code)}));if(items.some(i=>!i.p||i.qty>10||i.qty>i.p.stock))return json(400,{error:'invalid stock'});
 if(db.db.prepare('select count(*) n from lab_quotes where token=?').get(token).n>=20)return json(429,{error:'limit'});
 const id=randomUUID(),total=items.reduce((n,i)=>n+i.qty*i.p.priceCents,0),lines=items.map(i=>({code:i.code,qty:i.qty,name:i.p.name,priceCents:i.p.priceCents}));db.db.exec('BEGIN');try{db.db.prepare('insert into lab_quotes values(?,?,?,?,?,?,?)').run(token,data.customer,id,items[0].code,items[0].qty,total,'quoted');db.db.prepare('insert into lab_quote_items values(?,?)').run(id,JSON.stringify(lines));db.db.exec('COMMIT')}catch(e){db.db.exec('ROLLBACK');throw e}return json(200,{id,items:lines,name:lines.map(i=>i.qty+' × '+i.name).join(' + '),totalCents:total,payment:'pix',delivery:'retirada',status:'quoted'});
 }
 if(u.pathname==='/lab-resume'||u.pathname==='/lab-confirm'||u.pathname==='/lab-approve'){
 const q=db.db.prepare('select * from lab_quotes where token=? and customer=? and id=?').get(token,data.customer,String(data.id));if(!q)return json(404,{error:'quote'});
 if(u.pathname==='/lab-resume'){const stored=db.db.prepare('select items from lab_quote_items where id=?').get(q.id);return json(200,{id:q.id,status:q.status,totalCents:q.total,items:stored?JSON.parse(stored.items):[{code:q.code,qty:q.qty}],payment:'pix',delivery:'retirada'})}
 if(u.pathname==='/lab-confirm'){if(data.confirm!==true||q.status!=='quoted')return json(409,{error:'confirmation required'});db.db.prepare("update lab_quotes set status='confirmed' where id=?").run(q.id);return json(200,{status:'confirmed'})}
 if(q.status!=='confirmed'&&q.status!=='recorded'||data.approve!==true)return json(409,{error:'approval required'});
 const products=await liveCatalog(),stored=db.db.prepare('select items from lab_quote_items where id=?').get(q.id),items=stored?JSON.parse(stored.items):[{code:q.code,qty:q.qty,priceCents:q.total/q.qty}];if(items.some(i=>products.find(p=>p.code===i.code)?.priceCents!==i.priceCents))return json(409,{error:'price changed'});
 const env=process.env;if(!env.LAB_SUPABASE_ORDER_SECRET)return json(503,{error:'disabled'});
 const r=await fetch(env.LAB_SUPABASE_URL+'/rest/v1/rpc/ai_lab_record',{method:'POST',headers:{apikey:env.LAB_SUPABASE_KEY,'Content-Type':'application/json'},body:JSON.stringify({p_secret:env.LAB_SUPABASE_ORDER_SECRET,p_tenant:'demo-'+token,p_request:q.id,p_items:items.map(({code,qty})=>({code,qty})),p_payment:'pix'}),signal:AbortSignal.timeout(8000)});
 if(!r.ok)return json(409,{error:'isolated recording failed or stock unavailable'});const result=await r.json();db.db.prepare("update lab_quotes set status='recorded' where id=?").run(q.id);return json(200,{status:'recorded',...result});
 }
 if(u.pathname==='/state'){const s=db.get('demo-'+token,String(data.customer||'a'));return json(200,{state:s,total:db.sum(s),calls:ai.calls})}
 if(u.pathname==='/event'){if(!['a','b'].includes(data.customer))return json(400,{error:'customer'});if(db.get('demo-'+token,data.customer).events.length>=200)return json(429,{error:'demo capacity'});return json(200,db.act('demo-'+token,data.customer,data.event))}
 // public demo never invokes paid services or receives real personal data.
 return json(404,{error:'not found'});
 }catch{return json(400,{error:'invalid request'})}
}
const app=http.createServer((req,res)=>{if(!durable)return handle(req,res);serial=serial.then(()=>handle(req,res)).catch(()=>{if(!res.headersSent)res.writeHead(503);res.end()})});
app.listen(Number(process.env.PORT||8787),'0.0.0.0');

