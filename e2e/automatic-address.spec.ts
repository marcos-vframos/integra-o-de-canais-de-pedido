import {test,expect} from '@playwright/test'
import {seedMenu,seedStock} from '../src/lib/seeds'
const postal={cep:'12426-090',logradouro:'Rua Junércio Ferreira Paiva',bairro:'Residencial Arco-Íris',localidade:'Pindamonhangaba',uf:'SP'}
const pointA={lat:-22.9528467,lng:-45.4997486},pointB={lat:-22.9533,lng:-45.50002}
function geo(point=pointA,number=''){return {features:[{geometry:{type:'Point',coordinates:[point.lng,point.lat]},properties:{osm_id:number||208922587,osm_key:'highway',type:'street',name:'Rua Junercio Pereira Paiva',locality:'Resdiencial Arco Íris',district:'Pindamonhangaba',city:'Pindamonhangaba',state:'São Paulo',postcode:'12426-050',countrycode:'BR',housenumber:number}}]}}
async function checkout(page:any,quoteHandler?:(route:any)=>Promise<void>){
 await page.route('**/*.supabase.co/**',async(route:any)=>{
  const url=route.request().url()
  if(url.includes('/delivery-routing')){
   if(quoteHandler)return quoteHandler(route)
   return route.fulfill({json:{fee:3,nearestName:'Araretama',route:{distanceKm:.5183,durationMinutes:2,provider:'OSRM',traffic:'unavailable',warnings:[]}}})
  }
  const rows=url.includes('/clarity_status')?{enabled:false,projectId:'zjor4kqw2z'}:url.includes('/store_pilot_status')?{managed:true,state:'RUNNING',serverNow:new Date().toISOString(),acceptsOrders:true,integrationTest:false}:/\/menu\?/.test(url)?seedMenu().map(item=>({...item,id:item.code})):/\/(catalog_inventory|inventory)\?/.test(url)?seedStock().map(item=>({...item,id:item.code,qty:500})):[]
  return route.fulfill({json:rows})
 })
 await page.route('https://viacep.com.br/ws/**',route=>route.fulfill({json:postal}))
 await page.route('https://photon.komoot.io/**',route=>{const u=new URL(route.request().url()),number=u.searchParams.get('housenumber')||u.searchParams.get('q')?.match(/, (99|200),/)?.[1]||'';return route.fulfill({json:geo(number==='200'?pointB:pointA,number)})})
 await page.goto('/',{waitUntil:'domcontentloaded'})
 await expect(page.getByRole('button',{name:/Abrir cesta de pedidos com/})).toBeVisible()
 await page.getByRole('button',{name:'Personalizar e pedir Americano sem sair da página',exact:true}).click()
 await page.getByRole('button',{name:'Adicionar ao carrinho',exact:true}).click()
 await page.getByRole('button',{name:/Abrir cesta de pedidos com/}).click()
 await expect(page.getByLabel('CEP',{exact:true})).toBeVisible()
}
test('CEP calculates the registered quote and moves the map without a confirmation button; number refines automatically',async({page})=>{
 const requests:any[]=[]
 await checkout(page,async route=>{requests.push(route.request().postDataJSON());await route.fulfill({json:{fee:3,nearestName:'Araretama',route:{distanceKm:.5183,durationMinutes:2,provider:'OSRM',traffic:'unavailable',warnings:[]}}})})
 await page.getByLabel('CEP',{exact:true}).fill('12426090')
 await expect(page.getByText(/Taxa estimada:/).first()).toContainText(/3,00/)
 await expect(page.getByLabel('Mapa do endereço de entrega',{exact:true})).toHaveAttribute('data-delivery-lat',String(pointA.lat))
 await expect(page.getByRole('button',{name:/Confirmar endereço e calcular taxa/})).toHaveCount(0)
 await page.getByLabel('Número da casa',{exact:true}).fill('99')
 await expect(page.getByText(/Taxa de entrega:/).first()).toContainText(/3,00/)
 const before=requests.length
 await page.getByLabel('Ponto de referência ou complemento',{exact:true}).fill('Portão azul')
 await page.waitForTimeout(900)
 expect(requests.length).toBe(before)
 expect(requests.at(-1).destination).toEqual(pointA)
})
test('a late response for the previous number cannot replace the latest pin or fee',async({page})=>{
 let hold=false,oldRequested=false
 await checkout(page,async route=>{const p=route.request().postDataJSON().destination,old=p.lat===pointA.lat;if(old&&hold){oldRequested=true;await new Promise(r=>setTimeout(r,2000))}await route.fulfill({json:{fee:old?3:5,nearestName:old?'Araretama':'Fixture de outra taxa',route:{distanceKm:old?0.5:1,durationMinutes:2,provider:'OSRM',traffic:'unavailable',warnings:[]}}})})
 await page.getByLabel('CEP',{exact:true}).fill('12426090')
 await expect(page.getByText(/Taxa estimada:/).first()).toContainText(/3,00/)
 hold=true
 await page.getByLabel('Número da casa',{exact:true}).fill('99')
 await expect.poll(()=>oldRequested).toBe(true)
 await page.getByLabel('Número da casa',{exact:true}).fill('200')
 await expect(page.getByText(/Taxa de entrega:/).first()).toContainText(/5,00/)
 await page.waitForTimeout(2300)
 await expect(page.getByText(/Taxa de entrega:/).first()).toContainText(/5,00/)
 await expect(page.getByLabel('Mapa do endereço de entrega',{exact:true})).toHaveAttribute('data-delivery-lat',String(pointB.lat))
})
