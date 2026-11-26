import {test} from 'node:test'
import assert from 'node:assert/strict'
import {matchesProductSearch,productQuickCode,productSearchTags} from '../src/lib/productSearch.ts'
import {seedMenu} from '../src/lib/seeds.ts'
const menu=seedMenu().map(i=>({...i,id:i.code}))
test('short codes remain unique and stable independently of sorting and filtering',()=>{const codes=menu.map(productQuickCode);assert.equal(new Set(codes).size,codes.length);assert.equal(productQuickCode(menu.find(i=>i.code==='c-americano')),'002');assert.equal(productQuickCode(menu.find(i=>i.code==='c-xtudo')),'012')})
test('search finds accents, punctuation, shortcut codes and associated terms across categories',()=>{const x=menu.find(i=>i.code==='c-xbaconegg');assert.ok(matchesProductSearch(x,'xis bacon ovo'));assert.ok(matchesProductSearch(x,'11'));assert.ok(matchesProductSearch(x,'011'));assert.ok(matchesProductSearch(x,'x-bacon'));assert.ok(!matchesProductSearch(x,'frango'));assert.ok(productSearchTags(x).includes('ovo'));assert.ok(matchesProductSearch(menu.find(i=>i.code==='c-hamburguer'),'hamburger'));assert.ok(matchesProductSearch(menu.find(i=>i.code==='f-carijo'),'frango'))})

test('numeric shortcuts match only one item, never a containing code such as 112',()=>{assert.deepEqual(menu.filter(i=>matchesProductSearch(i,'012')).map(i=>i.code),['c-xtudo']);assert.deepEqual(menu.filter(i=>matchesProductSearch(i,'12')).map(i=>i.code),['c-xtudo'])})
