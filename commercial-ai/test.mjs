import {test} from 'node:test';import assert from 'node:assert/strict';import {session,add,total,respond,approve} from './engine.mjs';
test('centavos e quantidade',()=>{let s=session();add(s,'bacon',2);assert.equal(total(s),5200);assert.match(add(s,'bacon',30),/indisponível/)});
test('fluxo completo e idempotência',()=>{let s=session();respond(s,'2 bacon','1');respond(s,'2 bacon','1');assert.equal(total(s),5200);respond(s,'retirada');respond(s,'pix');respond(s,'confirmo');assert.equal(s.status,'aguardando');approve(s);approve(s);assert.equal(s.orders.length,1)});
test('entrega sem endereço bloqueada',()=>{let s=session();add(s,'bacon');respond(s,'entrega 12426090');respond(s,'pix');respond(s,'confirmo');assert.equal(s.status,'aberto')});
test('troco insuficiente bloqueado',()=>{let s=session();add(s,'bacon');respond(s,'retirada');respond(s,'dinheiro para 10');respond(s,'confirmo');assert.equal(s.status,'aberto')});
test('reclamação interrompe automação',()=>{let s=session();respond(s,'pedido errado');respond(s,'pix');assert.equal(s.status,'humano');assert.equal(s.payment,null)});
test('observador não registra',()=>{let s=session();s.mode='observador';add(s,'bacon');respond(s,'retirada');respond(s,'pix');respond(s,'confirmo');assert.equal(s.status,'aberto');assert.equal(s.orders.length,0)});
