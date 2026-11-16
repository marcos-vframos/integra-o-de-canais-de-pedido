import {test} from 'node:test'
import assert from 'node:assert/strict'
import {searchDeliveryLocations,coordinateSearch,postalResults,photonResults} from '../src/lib/deliveryLocationSearch.ts'
test('coordinate lookup accepts decimal coordinates and rejects malformed or impossible points',()=>{
 assert.deepEqual(coordinateSearch('-22.9238, -45.4740')[0].lat,-22.9238)
 assert.equal(coordinateSearch('-22.9 -45.4')[0].lng,-45.4)
 for(const value of ['91,10','abc','-22.9','-22.9,-45.4,3'])assert.throws(()=>coordinateSearch(value))
})
test('postal lookup never invents latitude, longitude or a delivery fee',()=>{
 const row=postalResults({cep:'12400-010',logradouro:'Rua Teste',bairro:'Centro',localidade:'Pindamonhangaba',uf:'SP'})[0]
 assert.equal(row.cep,'12400-010');assert.equal(row.lat,undefined);assert.equal(row.fee,undefined)
 assert.equal(postalResults({erro:true}).length,0);assert.equal(postalResults({cep:'abc'}).length,0)
})
test('map results decode GeoJSON longitude/latitude and discard invalid or foreign results',()=>{
 const data={features:[{geometry:{type:'Point',coordinates:[-45.47,-22.92]},properties:{name:'Praça',city:'Pindamonhangaba',countrycode:'BR'}},{geometry:{type:'Point',coordinates:[999,999]},properties:{}},{geometry:{type:'Point',coordinates:[1,1]},properties:{countrycode:'DE'}}]}
 const rows=photonResults(data);assert.equal(rows.length,1);assert.equal(rows[0].lat,-22.92);assert.equal(rows[0].lng,-45.47)
})
test('CEP validates before networking; successful lookups are cached',async()=>{
 let calls=0;const fetcher=async url=>{calls++;assert.equal(url,'https://viacep.com.br/ws/12400011/json/');return {ok:true,json:async()=>({cep:'12400-011',logradouro:'Rua Teste',localidade:'Pindamonhangaba',uf:'SP'})}}
 await assert.rejects(()=>searchDeliveryLocations('cep','123','Pindamonhangaba','SP',undefined,fetcher),/8 dígitos/)
 assert.equal(calls,0)
 const first=await searchDeliveryLocations('cep','12400-011','Pindamonhangaba','SP',undefined,fetcher)
 first[0].label='changed'
 assert.notEqual((await searchDeliveryLocations('cep','12400011','Pindamonhangaba','SP',undefined,fetcher))[0].label,'changed');assert.equal(calls,1)
})
test('street query sends city/UF, encodes road name, and surfaces provider failures',async()=>{
 const fetcher=async url=>{assert.ok(url.includes('/SP/Pindamonhangaba/Rua%20Teste/json/'));return {ok:true,json:async()=>[{cep:'12400-012',logradouro:'Rua Teste',bairro:'Centro'}]}}
 assert.equal((await searchDeliveryLocations('street','Rua Teste','Pindamonhangaba','SP',undefined,fetcher)).length,1)
 await assert.rejects(()=>searchDeliveryLocations('place','Local inexistente','Pindamonhangaba','SP',undefined,async()=>({ok:false,status:429})),/ocupado/)
})
