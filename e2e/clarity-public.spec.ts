import {test,expect} from '@playwright/test'
test.beforeEach(async({page})=>{
 await page.route('**/*.supabase.co/**',route=>{
  const url=route.request().url()
  const body=url.includes('/clarity_status')?{enabled:true,projectId:'zjor4kqw2z'}:url.includes('/store_pilot_status')?{managed:true,state:'RUNNING',serverNow:new Date().toISOString(),acceptsOrders:true,integrationTest:false}:[]
  return route.fulfill({json:body})
 })
 await page.route('https://www.clarity.ms/tag/**',route=>route.fulfill({contentType:'application/javascript',body:'window.__clarityTestLoaded=true;'}))
})
test('no external tag before consent; accepting loads the supplied project and checkout stops the session',async({page})=>{
 let loads=0;page.on('request',r=>{if(r.url().startsWith('https://www.clarity.ms/tag/'))loads++})
 await page.goto('/',{waitUntil:'domcontentloaded'})
 await expect(page.getByRole('button',{name:'Recusar análise',exact:true})).toBeVisible()
 expect(loads).toBe(0)
 await page.getByRole('button',{name:'Tenho 18 anos ou mais e aceito',exact:true}).click()
 await expect(page.locator('#loyola-clarity-script')).toHaveAttribute('src','https://www.clarity.ms/tag/zjor4kqw2z')
 await expect(page.locator('html')).toHaveAttribute('data-clarity-mask','true')
 await page.getByRole('button',{name:/Minha conta|Meus pedidos|Entrar/i}).first().click()
 await expect(page.locator('#loyola-clarity-script')).toHaveCount(0)
})
test('refusing persists without loading Clarity',async({page})=>{
 let loads=0;page.on('request',r=>{if(r.url().startsWith('https://www.clarity.ms/tag/'))loads++})
 await page.goto('/',{waitUntil:'domcontentloaded'})
 await page.getByRole('button',{name:'Recusar análise',exact:true}).click()
 await page.reload()
 await expect(page.getByRole('button',{name:'Privacidade · Análise recusada',exact:true})).toBeVisible()
 expect(loads).toBe(0)
})
