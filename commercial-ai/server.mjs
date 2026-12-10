import http from 'node:http';
import {randomUUID,createHmac,timingSafeEqual} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {createStore,catalog} from './core.mjs';
import {createAI} from './ai-adapter.mjs';
import {loadCatalog} from './catalog-contract.mjs';
const db=createStore(process.env.LAB_DB||'lab.sqlite');
const ai=createAI();
db.db.exec('CREATE TABLE IF NOT EXISTS demo_tokens(token TEXT PRIMARY KEY, created INTEGER)');
const app=http.createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'");
 const json=(code,v)=>{res.writeHead(code,{'Content-Type':'application/json'});res.end(JSON.stringify(v))};
 const u=new URL(req.url,'http://localhost');try{
 if(req.method==='GET'&&u.pathname==='/'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});return res.end(await readFile(new URL('./index.html',import.meta.url)))}
 if(req.method==='GET'&&u.pathname==='/catalogo-verificado'){const d=loadCatalog();return json(200,{source:d.source,captured:d.captured,availability:'unverified',orderAllowed:false,products:d.products.map(({code,name,category,priceCents})=>({code,name,category,priceCents}))})}
 if(req.method==='GET'&&u.pathname==='/health')return json(200,{environment:'homologacao',catalog:'ficticio',liveOrders:false,openaiEnabled:process.env.ENABLE_OPENAI_TEST==='yes',calls:ai.calls});
 if(req.method==='GET'&&u.pathname==='/webhook'){if(!process.env.META_VERIFY_TOKEN||u.searchParams.get('hub.mode')!=='subscribe'||u.searchParams.get('hub.verify_token')!==process.env.META_VERIFY_TOKEN)return json(403,{error:'forbidden'});return res.end(u.searchParams.get('hub.challenge')||'')}
 if(req.method!=='POST')return json(404,{error:'not found'});
 let chunks=[],n=0;for await(const chunk of req){n+=chunk.length;if(n>350000)return json(413,{error:'too large'});chunks.push(chunk)}const body=Buffer.concat(chunks);
 if(u.pathname==='/webhook'){if(!process.env.META_APP_SECRET)return json(503,{error:'not configured'});const expected=Buffer.from('sha256='+createHmac('sha256',process.env.META_APP_SECRET).update(body).digest('hex')),sig=Buffer.from(String(req.headers['x-hub-signature-256']||''));if(sig.length!==expected.length||!timingSafeEqual(sig,expected))return json(403,{error:'signature'});JSON.parse(body);return json(200,{received:true,processed:false})}
 const origin=req.headers.origin;if(origin&&new URL(origin).host!==req.headers.host)return json(403,{error:'origin'});
 if(u.pathname==='/session'){if(db.db.prepare('SELECT count(*) n FROM demo_tokens').get().n>=200)return json(429,{error:'demo capacity'});const token=randomUUID();db.db.prepare('INSERT INTO demo_tokens VALUES(?,?)').run(token,Date.now());return json(201,{token,catalog})}
 const token=String(req.headers.authorization||'').replace(/^Bearer /,'');if(!/^[a-f0-9-]{36}$/.test(token)||!db.db.prepare('SELECT token FROM demo_tokens WHERE token=?').get(token))return json(401,{error:'session'});
 const data=JSON.parse(body);
 if(!['a','b'].includes(data.customer))return json(400,{error:'customer'});
 if(u.pathname==='/state'){const s=db.get('demo-'+token,String(data.customer||'a'));return json(200,{state:s,total:db.sum(s),calls:ai.calls})}
 if(u.pathname==='/event'){if(!['a','b'].includes(data.customer))return json(400,{error:'customer'});if(db.get('demo-'+token,data.customer).events.length>=200)return json(429,{error:'demo capacity'});return json(200,db.act('demo-'+token,data.customer,data.event))}
 // public demo never invokes paid services or receives real personal data.
 return json(404,{error:'not found'});
 }catch{return json(400,{error:'invalid request'})}
});
app.listen(Number(process.env.PORT||8787),'0.0.0.0');
