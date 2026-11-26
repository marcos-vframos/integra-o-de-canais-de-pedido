import {test} from 'node:test'
import assert from 'node:assert/strict'
import {addressQuery,addressMatches,deliveryLocationKey,resolveDeliveryAddress} from '../src/lib/deliveryAddressLookup.ts'
import {photonResults} from '../src/lib/deliveryLocationSearch.ts'
const postal={cep:'12426-090',logradouro:'Rua Junércio Ferreira Paiva',bairro:'Residencial Arco-Íris',localidade:'Pindamonhangaba',uf:'SP'}
const geo={features:[{geometry:{type:'Point',coordinates:[-45.4997486,-22.9528467]},properties:{osm_id:208922587,osm_key:'highway',type:'street',name:'Rua Junercio Pereira Paiva',locality:'Resdiencial Arco Íris',district:'Pindamonhangaba',city:'Pindamonhangaba',state:'São Paulo',postcode:'12426-050',countrycode:'BR'}}]}
test('address query places house number next to the street, without treating reference as location',()=>{
 assert.equal(addressQuery('Rua Teste, Centro, Pindamonhangaba - SP','99'),'Rua Teste, 99, Centro, Pindamonhangaba - SP')
 assert.equal(deliveryLocationKey('Rua Teste ','12426-090','99'),deliveryLocationKey('Rua Teste','12426090','99'))
})
test('12426-090 resolves corroborated street divergence and exposes approximate precision instead of a false exact house',async()=>{
 const calls=[]
 const fetcher=async url=>{calls.push(String(url));return {ok:true,status:200,json:async()=>String(url).includes('viacep')?postal:String(url).includes('/structured')?{features:[]}:geo}}
 const rows=await resolveDeliveryAddress('','12426090','',undefined,fetcher)
 assert.equal(rows.length,1);assert.equal(rows[0].lat,-22.9528467);assert.equal(rows[0].lng,-45.4997486);assert.equal(rows[0].precision,'postal');assert.match(rows[0].warning,/diverge/)
 assert.equal(calls.some(url=>url.includes('/structured?')&&url.includes('postcode=12426-090')),true)
})
test('fuzzy road matching needs corroborating neighborhood; unrelated roads, cities and house numbers never pass',()=>{
 const [row]=photonResults(geo)
 assert.equal(addressMatches([row],postal.logradouro,postal.cep,'99','Residencial Arco-Íris').length,1)
 assert.equal(addressMatches([row],postal.logradouro,postal.cep,'99','Centro').length,0)
 assert.equal(addressMatches([{...row,city:'Taubaté'}],postal.logradouro,postal.cep,'99',postal.bairro).length,0)
 assert.equal(addressMatches([{...row,houseNumber:'100'}],postal.logradouro,postal.cep,'99',postal.bairro).length,0)
 assert.equal(addressMatches([{...row,street:'Rua Professor Carlos Ferreira César'}],postal.logradouro,postal.cep,'99',postal.bairro).length,0)
})
test('exact house result wins over street centroid, and different plausible places remain explicit choices',()=>{
 const base={id:'street',label:'Rua Teste',street:'Rua Teste',city:'Pindamonhangaba',state:'SP',lat:-22.95,lng:-45.5,provider:'Photon / OpenStreetMap'}
 assert.deepEqual(addressMatches([base,{...base,id:'house',lat:-22.951,houseNumber:'99'}],'Rua Teste','','99').map(r=>r.id),['house'])
 assert.equal(addressMatches([base,{...base,id:'other',lat:-22.96}],'Rua Teste','','').length,2)
})
