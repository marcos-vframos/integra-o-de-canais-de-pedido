import {test} from 'node:test'
import assert from 'node:assert/strict'
import {accentForeground,deliveryQuoteReady,evidenceCopy,editorialText,recipeCaption} from '../src/lib/commercePresentation.ts'
import {deliveryAddressCandidates} from '../src/lib/deliveryLocationSearch.ts'
test('delivery cannot be finalized with an unconfirmed, stale, failed or pending quote',()=>{
 const route={distanceKm:4}
 assert.equal(deliveryQuoteReady('retirada',false,null,'',false),true)
 assert.equal(deliveryQuoteReady('entrega',true,route,'',false),true)
 for(const [confirmed,quote,pending,busy] of [[false,route,'',false],[true,null,'',false],[true,route,'Fora de cobertura',false],[true,route,'',true]])assert.equal(deliveryQuoteReady('entrega',confirmed,quote,pending,busy),false)
})
test('public accent chooses WCAG AA text contrast for every color channel sample',()=>{
 const luminance=hex=>{const v=[1,3,5].map(i=>{const c=parseInt(hex.slice(i,i+2),16)/255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4});return .2126*v[0]+.7152*v[1]+.0722*v[2]}
 for(let r=0;r<256;r+=17)for(let g=0;g<256;g+=17)for(let b=0;b<256;b+=17){const color='#'+[r,g,b].map(c=>c.toString(16).padStart(2,'0')).join('');const l=luminance(color),foreground=accentForeground(color);assert.ok((foreground==='#000000'?(l+.05)/.05:1.05/(l+.05))>=4.5,color)}
 assert.equal(accentForeground('#fff'),'#000000');assert.equal(accentForeground('#111'),'#ffffff')
})
test('ambiguous places remain selectable; duplicate coordinates and other cities are removed',()=>{
 const point=(id,city,lat,lng)=>({id,label:id,city,lat,lng,provider:'Photon / OpenStreetMap'})
 const rows=[point('first','Pindamonhangaba',-22.9,-45.4),point('duplicate','Pindamonhangaba',-22.90001,-45.40001),point('second','Pindamonhangaba',-22.92,-45.42),point('wrong-city','Taubaté',-22.9,-45.4),point('invalid','Pindamonhangaba',200,200)]
 assert.deepEqual(deliveryAddressCandidates(rows).map(r=>r.id),['first','second'])
 assert.equal(deliveryAddressCandidates([rows[3]]).length,0)
})
test('catalog descriptions use the actual recipe and never invent missing ingredients',()=>{
 const item={name:'X-Teste',category:'Carnes',recipe:[{ingredientId:'beef'},{ingredientId:'cheese'},{ingredientId:'unknown'}]}
 assert.equal(recipeCaption(item,[{id:'uuid-beef',code:'beef',name:'Hambúrguer'},{id:'uuid-cheese',code:'cheese',name:'Queijo'}],'Confira a receita'),'Hambúrguer, Queijo.')
 assert.equal(recipeCaption(item,[],'Confira a receita'),'Confira a receita')
})
test('unverified award and score claims are contextualized and campaign spelling is corrected',()=>{
 assert.equal(evidenceCopy('Eleito melhor hamburgueria','Nossa cozinha'),'Nossa cozinha')
 assert.equal(evidenceCopy('Classificação 5,0 Real','Opinião dos clientes'),'Opinião dos clientes')
 assert.equal(evidenceCopy('Pão tostado na hora','Fallback'),'Pão tostado na hora')
 assert.equal(editorialText('BLACK FRAIDAY'),'Black Friday')
})

test('a similarly named avenue in the same city cannot supply the delivery fee',()=>{
 const result=(id,street)=>({id,label:street,street,city:'Pindamonhangaba',lat:-22.92,lng:-45.47,provider:'Photon / OpenStreetMap'})
 const expected='Avenida Prefeito Nicanor Ramos Nogueira, Araretama, Pindamonhangaba - SP'
 assert.equal(deliveryAddressCandidates([result('wrong','Avenida Prefeito Nicanor Ramos Oliveira')],'Pindamonhangaba',expected).length,0)
 assert.equal(deliveryAddressCandidates([result('right','Av. Prefeito Nicanor Ramos Nogueira')],'Pindamonhangaba',expected).length,1)
 assert.equal(deliveryAddressCandidates([result('numeric','Rua 7')],'Pindamonhangaba','Rua 7, Centro').length,1)
})
