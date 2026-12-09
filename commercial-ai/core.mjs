import {DatabaseSync} from 'node:sqlite';
import {randomUUID,createHash} from 'node:crypto';
import {interpret} from './language.mjs';
const norm=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
export const catalog=[{id:'bacon',name:'X-Bacon',price:2600,stock:20,ingredients:['bacon','cebola','alface'],extras:{queijo:300}},{id:'salada',name:'X-Salada',price:2200,stock:15,ingredients:['tomate','alface','cebola'],extras:{queijo:300}},{id:'coca',name:'Coca-Cola 2L',price:1200,stock:10,ingredients:[],extras:{}}];
export const money=n=>(n/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
export function createStore(file=':memory:'){
 const db=new DatabaseSync(file);db.exec('PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS sessions(tenant TEXT,customer TEXT,data TEXT,PRIMARY KEY(tenant,customer)); CREATE TABLE IF NOT EXISTS orders(tenant TEXT, id TEXT, customer TEXT, data TEXT, PRIMARY KEY(tenant,id));');
 const fresh=()=>({cart:[],mode:'assistido',status:'aberto',payment:null,cash:null,delivery:null,fee:0,address:'',events:[],seen:{},paused:false,quote:null,personality:'cordial',hours:'17:00–03:00'});
 const get=(t,c)=>JSON.parse(db.prepare('SELECT data FROM sessions WHERE tenant=? AND customer=?').get(t,c)?.data||JSON.stringify(fresh()));
 const save=(t,c,s)=>db.prepare('INSERT INTO sessions VALUES(?,?,?) ON CONFLICT(tenant,customer) DO UPDATE SET data=excluded.data').run(t,c,JSON.stringify(s));
 const sum=s=>s.cart.reduce((n,x)=>n+x.qty*(catalog.find(p=>p.id===x.id).price+(x.extra?catalog.find(p=>p.id===x.id).extras[x.extra]:0)),0)+s.fee;
 const snapshot=s=>JSON.stringify([s.cart,s.delivery,s.fee,s.address,s.payment,s.cash]);
 const ready=s=>s.cart.length&&s.delivery&& (s.delivery==='retirada'||s.address&&s.fee>=0&&s.cep==='12426090')&&s.payment&&(s.payment!=='dinheiro'||Number.isSafeInteger(s.cash)&&s.cash>=sum(s));
 const totalStock=(t,id)=>db.prepare('SELECT data FROM orders WHERE tenant=?').all(t).reduce((n,r)=>n+JSON.parse(r.data).cart.filter(x=>x.id===id).reduce((a,x)=>a+x.qty,0),0);
 const record=(t,c,s)=>{if(s.paused||s.mode==='observador'||s.status!=='aguardando'||!ready(s)||s.quote!==snapshot(s))return 'Registro bloqueado.';
 for(const p of catalog){const qty=s.cart.filter(x=>x.id===p.id).reduce((a,x)=>a+x.qty,0);if(qty+totalStock(t,p.id)>p.stock){s.status='humano';return 'Estoque alterado; equipe deve revisar.'}}
 const id=createHash('sha256').update(t+'|'+c+'|'+s.quoteId).digest('hex').slice(0,18);db.prepare('INSERT OR IGNORE INTO orders VALUES(?,?,?,?)').run(t,id,c,JSON.stringify({cart:s.cart,total:sum(s),payment:s.payment,paymentStatus:'pendente',status:'pendente',origin:'whatsapp-lab'}));s.status='registrado';s.orderId=id;return 'Pedido fictício '+id+' registrado. Nenhuma cobrança ou envio real.'};
 function act(t,c,event){
 if(!/^[a-zA-Z0-9_-]{1,80}$/.test(t)||!/^[a-zA-Z0-9_-]{1,80}$/.test(c)||!/^[a-zA-Z0-9_-]{1,100}$/.test(event.id||''))throw Error('Identificação inválida');
 db.exec('BEGIN IMMEDIATE');try{
 const s=get(t,c),start=performance.now();if(Object.hasOwn(s.seen,event.id)){db.exec('COMMIT');return {state:s,total:sum(s),reply:s.seen[event.id],duplicate:true}}
 let r='';const raw=String(event.text||'').slice(0,1000),a=norm(raw);
 if(event.type==='pause'){s.paused=!!event.value;r=s.paused?'Pausado.':'Retomado.'}
 else if(event.type==='mode'&&['observador','assistido','autonomo'].includes(event.value)){s.mode=event.value;s.quote=null;if(s.status==='aguardando')s.status='aberto';r='Modo alterado.'}
 else if(event.type==='handoff'||/alerg|reclam|estorno|intoxic|humano/.test(a)){s.status='humano';s.quote=null;r='Encaminhado à equipe humana.'}
 else if(s.paused)r='Pausa emergencial ativa.';
 else if(event.type==='configure'){s.personality=String(event.personality||'cordial').slice(0,80);s.hours=String(event.hours||'').slice(0,40);r='Configuração local salva.'}
 else if(event.type==='approve')r=s.mode==='assistido'?record(t,c,s):'Aprovação não permitida.';
 else if(event.type==='reject'&&s.status==='aguardando'){s.status='aberto';s.quote=null;r='Pedido rejeitado; revise o carrinho.'}
 else if(event.type==='resume'&&s.status==='humano'){s.status='aberto';s.quote=null;r='Equipe retomou o atendimento.'}
 else if(s.status==='registrado')r='Pedido '+s.orderId+' aguardando operação fictícia.';
 else if(s.status==='humano')r='Atendimento com a equipe.';
 else if(s.mode==='observador')r='Modo observador: mensagem registrada sem ação comercial.';
 else if(/^(confirmo|confirmar|pode fechar)[.!]?$/.test(a)){if(!ready(s)||!s.quote||s.quote!==snapshot(s))r='Solicite e revise o resumo antes de confirmar.';else {s.status='aguardando';r=s.mode==='autonomo'?record(t,c,s):'Confirmado; aguardando aprovação do operador.'}}
 else if(s.status==='aguardando')r='Aguardando operador; rejeite para editar.';
 else if(a==='resumo'){if(!ready(s))r='Faltam itens, modalidade, endereço ou pagamento.';else{s.quote=snapshot(s);s.quoteId=randomUUID();r=s.cart.map(x=>x.qty+' × '+catalog.find(p=>p.id===x.id).name+' '+x.note+(x.extra?' + '+x.extra:'')).join('; ')+' | '+s.delivery+' '+s.address+' | taxa '+money(s.fee)+' | '+s.payment+' | total '+money(sum(s))+(s.payment==='dinheiro'?' | troco '+money(s.cash-sum(s)):'')+'. Digite CONFIRMO.'}}
 else {s.quote=null;
 if(a==='retirada'){s.delivery='retirada';s.fee=0;s.address='';r='Retirada selecionada.'}
 else if(/^entrega 12426-?090$/.test(a)){s.delivery='entrega';s.cep='12426090';s.fee=300;s.address='';r='Taxa fictícia R$ 3,00. Informe endereço: rua e número.'}
 else if(a.startsWith('endereco:')&&s.delivery==='entrega'&&raw.slice(9).trim().length>5){s.address=raw.slice(9).trim();r='Endereço fictício registrado.'}
 else if(['pix','cartao'].includes(a)){s.payment=a;s.cash=null;r='Pagamento selecionado; não confirmado financeiramente.'}
 else if(/^dinheiro para \d{1,5}([,.]\d{2})?$/.test(a)){s.payment='dinheiro';s.cash=Math.round(Number(a.split(' ').at(-1).replace(',','.'))*100);r=s.cash>=sum(s)?'Troco: '+money(s.cash-sum(s)):'Valor insuficiente.'}
 else if(event.type==='remove'&&Number.isInteger(event.index)&&event.index>=0&&event.index<s.cart.length){s.cart.splice(event.index,1);r='Item removido.'}
 else if(event.type==='extra'&&Number.isInteger(event.index)&&s.cart[event.index]&&Object.hasOwn(catalog.find(p=>p.id===s.cart[event.index].id).extras,event.value)){s.cart[event.index].extra=event.value;r='Adicional atualizado.'}
 else {const i=interpret(raw,s,catalog);if(i.kind==='items'){const next=[...s.cart,...i.items];if(next.every(x=>Number.isSafeInteger(x.qty)&&x.qty>0&&catalog.some(p=>p.id===x.id&&(!x.note||p.ingredients.includes(x.note.replace('sem ','')))))&&catalog.every(p=>next.filter(x=>x.id===p.id).reduce((n,x)=>n+x.qty,0)+totalStock(t,p.id)<=p.stock)){s.cart=next;r='Carrinho atualizado.'}else{s.status='humano';r='Quantidade ou personalização não validada; encaminhado.'}}
 else if(i.kind==='query')r=catalog.map(p=>p.name+' '+money(p.price)+'; ingredientes de teste: '+p.ingredients.join(', ')).join(' | ');
 else if(i.kind==='greeting')r='Olá! O que deseja pedir?';
 else {s.status='humano';r='Solicitação ambígua; encaminhada para revisão.'}}
 }
 s.seen[event.id]=r;s.events.push({type:event.type,text:raw,reply:r,ms:Math.round(performance.now()-start),at:new Date().toISOString()});save(t,c,s);db.exec('COMMIT');return {state:s,total:sum(s),reply:r}
 }catch(e){db.exec('ROLLBACK');throw e}}
 return {get,act,db,sum};
}
