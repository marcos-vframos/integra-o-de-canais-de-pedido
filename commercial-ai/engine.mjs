export const menu=[{id:'bacon',name:'X-Bacon',price:2600,stock:20},{id:'salada',name:'X-Salada',price:2200,stock:15},{id:'coca',name:'Coca-Cola 2L',price:1200,stock:10}];
export const money=n=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(n/100);
export function session(){return {cart:[],delivery:null,fee:0,address:'',payment:null,cash:null,mode:'assistido',status:'aberto',orders:[],events:[],seen:[]}}
export function total(s){return s.cart.reduce((a,x)=>a+menu.find(m=>m.id===x.id).price*x.qty,0)+s.fee}
export function add(s,id,qty=1,note=''){const p=menu.find(x=>x.id===id);if(s.status!=='aberto'||!p||!Number.isInteger(qty)||qty<1||qty>p.stock-s.cart.filter(x=>x.id===id).reduce((a,x)=>a+x.qty,0))return 'Quantidade indisponível.';s.cart.push({id,qty,note:String(note).slice(0,100)});return 'Adicionado: '+qty+' '+p.name}
export function ready(s){return s.cart.length>0&&s.delivery&&(!['entrega'].includes(s.delivery)||s.address&&s.fee>0)&&s.payment&&(s.payment!=='dinheiro'||Number.isInteger(s.cash)&&s.cash>=total(s))}
export function approve(s){if(s.status!=='aguardando'||!ready(s)||s.orders.length)return 'Pedido não autorizado ou já registrado.';s.orders.push({id:'LAB-001',total:total(s),items:structuredClone(s.cart),origin:'whatsapp',status:'pendente'});s.status='registrado';return 'Pedido fictício LAB-001 registrado.'}
export function respond(s,raw,id){if(id&&s.seen.includes(id))return 'Evento duplicado ignorado.';if(id)s.seen.push(id);const t=String(raw).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');let r;
if(/reclam|errado|alerg|intoxic|humano|estorno/.test(t)){s.status='humano';r='Vou encaminhar à equipe. Não posso garantir ingredientes ou resolver estornos automaticamente.'}
else if(s.status==='humano')r='Atendimento reservado à equipe humana.';
else if(s.status==='registrado')r='Pedido LAB-001 registrado no laboratório; nenhuma entrega real foi acionada.';
else if(s.status==='aguardando')r='Aguardando aprovação humana.';
else if(/cardapio|menu/.test(t))r=menu.map(x=>x.name+' '+money(x.price)).join(' · ');
else if(/confirmar|confirmo/.test(t)){if(!ready(s))r='Faltam itens, modalidade, endereço/taxa ou pagamento válido.';else if(s.mode==='observador')r='Modo observador: nenhuma ação executada.';else{s.status='aguardando';r='Resumo confirmado pelo cliente. Aguarda aprovação humana.'}}
else if(/retirada|retirar/.test(t)){s.delivery='retirada';s.fee=0;s.address='';r='Retirada selecionada.'}
else if(/entrega/.test(t)||/12426-?090/.test(t)){s.delivery='entrega';s.fee=/12426-?090/.test(t)?300:0;r=s.fee?'Taxa fictícia R$ 3,00. Informe endereço: rua e número.':'Informe CEP para consultar a taxa demonstrativa.'}
else if(t.startsWith('endereco:')&&s.delivery==='entrega'){s.address=raw.slice(9).trim();r='Endereço registrado no laboratório.'}
else if(/pix|cartao|dinheiro|troco/.test(t)){s.payment=/pix/.test(t)?'pix':/cartao/.test(t)?'cartão':'dinheiro';const m=t.match(/(?:para|de)\s*(?:r\$\s*)?(\d+)(?:[,.](\d{2}))?/);s.cash=m?Number(m[1])*100+Number(m[2]||0):null;r=s.payment==='dinheiro'?(s.cash>=total(s)?'Troco: '+money(s.cash-total(s)):'Informe valor em dinheiro suficiente.'):'Pagamento selecionado; sem cobrança real.'}
else {const p=menu.filter(p=>t.includes(p.id));if(p.length===1&&!/sem|extra|adicion|dois|tres|quatro|uma|duas/.test(t)){const m=t.match(/\b(\d+)\b/);r=add(s,p[0].id,m?Number(m[1]):1)}else r='Preciso de uma solicitação por item. Use o carrinho para personalizar e evitar erros.'}
s.events.push({input:raw,reply:r});return r}
