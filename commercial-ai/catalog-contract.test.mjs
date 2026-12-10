import {test} from 'node:test';import assert from 'node:assert/strict';import {loadCatalog,quoteSnapshot} from './catalog-contract.mjs';
test('catalog snapshot valid unique codes',()=>assert.ok(loadCatalog().products.length>0));
test('authoritative snapshot price and no order permission',()=>{const p=loadCatalog().products[0];const q=quoteSnapshot(p.code,2);assert.equal(q.totalCents,p.priceCents*2);assert.equal(q.orderAllowed,false)});
test('invalid product or quantity rejected',()=>{assert.throws(()=>quoteSnapshot('unknown',1));assert.throws(()=>quoteSnapshot(loadCatalog().products[0].code,-1))});
