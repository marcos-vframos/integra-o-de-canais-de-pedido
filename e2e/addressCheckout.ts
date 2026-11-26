import {expect} from '@playwright/test'
import {seedMenu,seedStock} from '../src/lib/seeds'
const postal={cep:'12426-090',logradouro:'Rua Junércio Ferreira Paiva',bairro:'Residencial Arco-Íris',localidade:'Pindamonhangaba',uf:'SP'}
export const pointA={lat:-22.9528467,lng:-45.4997486};export const pointB={lat:-22.9533,lng:-45.50002}
function geo(point=pointA,number=''){return {features:[{geometry:{type:'Point',coordinates:[point.lng,point.lat]},properties:{osm_id:number||208922587,osm_key:'highway',type:'street',name:'Rua Junercio Pereira Paiva',locality:'Resdiencial Arco Íris',district:'Pindamonhangaba',city:'Pindamonhangaba',state:'São Paulo',postcode:'12426-050',countrycode:'BR',housenumber:number}}]}}
export async function checkout(page:any,quoteHandler?:(route:any)=>Promise<void>){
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
 await page.getByRole('button',{name:'Continuar',exact:true}).click()
 await expect(page.getByLabel('CEP',{exact:true})).toBeVisible()
}
