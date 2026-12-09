export function interpret(raw,s,menu){
 const t=String(raw).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
 if(/alerg|reclam|errado|intoxic|estorno|humano/.test(t))return {kind:'handoff'};
 if(/^(?:sim[, ]*)?(?:confirmo|confirmar|pode fechar|fechar pedido)[.! ]*$/.test(t))return {kind:'command',text:'confirmo'};
 if(/\b(?:nao|cancel|retir[ae]r? o|tira|remov|trocar|sem querer)\b/.test(t))return {kind:'clarify'};
 if(/^(?:oi|ola|boa noite|bom dia|boa tarde)[!. ]*$/.test(t))return {kind:'greeting'};
 if(/^(?:quanto|qual|quais|tem|voces tem|me mostra|cardapio|menu)/.test(t))return {kind:'query'};
 const words={um:1,uma:1,dois:2,duas:2,tres:3,quatro:4,cinco:5};
 const found=[...t.matchAll(/\b(?:(\d+|um|uma|dois|duas|tres|quatro|cinco)\s+)?(?:x[- ]?)?(bacon|salada|coca(?:-cola)?(?:\s*2\s*l)?)(?=\b|$)(?:\s+sem\s+(cebola|tomate|alface))?/g)];
 if(found.length&&/^(?:quero|manda|gostaria|vou querer|me ve|mais|\d|um|uma|dois|duas|tres|quatro|cinco|x-)/.test(t)){
  const rest=t.replace(/\b(?:(\d+|um|uma|dois|duas|tres|quatro|cinco)\s+)?(?:x[- ]?)?(bacon|salada|coca(?:-cola)?(?:\s*2\s*l)?)(?=\b|$)(?:\s+sem\s+(cebola|tomate|alface))?/g,'').replace(/\b(quero|manda|gostaria|de|vou|querer|me|ve|mais|e|por|favor)\b/g,'').replace(/[\s,!.]/g,'');
  if(rest)return {kind:'clarify'};
  return {kind:'items',items:found.map(m=>({id:m[2].startsWith('coca')?'coca':m[2],qty:words[m[1]]||Number(m[1]||1),note:m[3]?'sem '+m[3]:''}))};
 }
 if(/^(?:retirada|retirar|entrega|endereco:|pix|cartao|dinheiro|troco|12426-?090)/.test(t))return {kind:'command',text:raw};
 if(/^(?:mais )?(?:um|uma|dois|duas|tres|\d+) (?:igual|iguais)$/.test(t)&&s.cart.length){const last=s.cart.at(-1);const q=t.match(/(?:um|uma|dois|duas|tres|\d+)/)[0];return {kind:'items',items:[{...last,qty:words[q]||Number(q)}]}}
 return {kind:'clarify'};
}
export function applyIntent(s,intent,api){
 if(intent.kind==='handoff')return api.respond(s,'atendimento humano');
 if(s.status!=='aberto')return api.respond(s,'estado');
 if(intent.kind==='greeting')return 'Olá! Sou o assistente experimental do Loyola’s. O que deseja pedir?';
 if(intent.kind==='query')return api.menu.map(x=>x.name+' '+api.money(x.price)).join(' · ');
 if(intent.kind==='command')return api.respond(s,intent.text);
 if(intent.kind==='items'){
  const draft=structuredClone(s);for(const item of intent.items){const r=api.add(draft,item.id,item.qty,item.note);if(!r.startsWith('Adicionado:'))return 'Não alterei o carrinho: quantidade ou produto indisponível.'}
  s.cart=draft.cart;return 'Carrinho atualizado: '+s.cart.map(x=>x.qty+' × '+api.menu.find(m=>m.id===x.id).name+(x.note?' ('+x.note+')':'')).join(', ')+'. Total '+api.money(api.total(s))+'.';
 }
 return 'Não entendi com segurança. Pode detalhar os itens ou escolher uma opção do cardápio?';
}
