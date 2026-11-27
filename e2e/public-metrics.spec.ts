import {test,expect} from '@playwright/test'
test('public metrics have no consent popup, no recorder and only bounded anonymous counter payloads',async({page})=>{
 const events:any[]=[],external:string[]=[]
 await page.route('**/*.supabase.co/**',route=>{
  const url=route.request().url()
  if(url.includes('/public_metric_status'))return route.fulfill({json:{enabled:true}})
  if(url.includes('/record_public_metric')){events.push(route.request().postDataJSON());return route.fulfill({json:true})}
  if(url.includes('/store_pilot_status'))return route.fulfill({json:{managed:false,state:'RUNNING',acceptsOrders:true,integrationTest:false}})
  return route.fulfill({json:[]})
 })
 page.on('request',r=>{if(/clarity\.ms|clarity\.microsoft/.test(r.url()))external.push(r.url())})
 await page.goto('/')
 await expect(page.getByText('Análise opcional de navegação',{exact:true})).toHaveCount(0)
 await expect(page.locator('#loyola-clarity-script')).toHaveCount(0)
 await expect.poll(()=>events.some(e=>e.p_event==='page_view')).toBe(true)
 expect(external).toEqual([])
 for(const event of events)expect(Object.keys(event).sort()).toEqual(['p_event','p_page','p_tenant'])
 await expect(page.getByText('Privacidade da medição de acessos',{exact:true})).toHaveCount(1)
})
