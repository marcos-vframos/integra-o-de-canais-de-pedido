import {test,expect} from '@playwright/test'
test('owner route requires application login and never exposes the health dashboard anonymously',async({page})=>{
 await page.goto('/painel-de-controle?area=health')
 await expect(page).toHaveURL(/\/login/)
 await expect(page.getByRole('button',{name:/Entrar no sistema/i})).toBeVisible()
 await expect(page.locator('input[type="password"]')).toHaveAttribute('autocomplete','current-password')
 await expect(page.getByRole('heading',{name:'Saúde e conversão',exact:true})).toHaveCount(0)
 await expect(page.getByText('Log in to Vercel',{exact:true})).toHaveCount(0)
})

test('owner PIN gate blocks dashboard loading until verified and can lock again',async({page})=>{
 let unlocked=false,reads=0
 const uid='11111111-1111-4111-8111-111111111111'
 await page.addInitScript(({uid})=>localStorage.setItem('loyolas_supabase_auth_v1',JSON.stringify({access_token:'test-token',refresh_token:'test-refresh',expires_at:Date.now()/1000+3600,user:{id:uid,email:'owner@example.invalid',role:'owner'}})),{uid})
 await page.route('**/*.supabase.co/**',async route=>{
  const url=route.request().url()
  if(url.includes('/auth/v1/user'))return route.fulfill({json:{id:uid,email:'owner@example.invalid'}})
  if(url.includes('/tenant_memberships'))return route.fulfill({json:[{role:'owner'}]})
  if(url.includes('/owner_pin_action')){const p=route.request().postDataJSON();if(p.p_action==='lock')unlocked=false;if(p.p_action==='unlock'){if(p.p_pin!=='8264')return route.fulfill({json:{ok:false,error:'PIN incorreto.'}});unlocked=true}return route.fulfill({json:{ok:true,configured:true,unlocked}})}
  if(url.includes('/owner_shift_period'))return route.fulfill({json:{revision:0,periods:[]}})
  if(url.includes('/control_access'))return route.fulfill({json:unlocked})
  if(/\/(orders|control_records|operation_audit)\?/.test(url))reads++
  return route.fulfill({json:[]})
 })
 await page.goto('/painel-de-controle')
 await expect(page.getByLabel('PIN do proprietário',{exact:true})).toBeVisible()
 expect(reads).toBe(0)
 await page.getByLabel('PIN do proprietário',{exact:true}).fill('0000')
 await page.getByRole('button',{name:'Abrir painel',exact:true}).click()
 await expect(page.getByRole('alert')).toContainText('PIN incorreto')
 expect(reads).toBe(0)
 await page.getByLabel('PIN do proprietário',{exact:true}).fill('8264')
 await page.getByRole('button',{name:'Abrir painel',exact:true}).click()
 await expect(page.getByRole('heading',{name:'Visão do proprietário',exact:true})).toBeVisible({timeout:15000})
 await expect.poll(()=>reads).toBeGreaterThan(0)
 await page.reload()
 await expect(page.getByRole('heading',{name:'Visão do proprietário',exact:true})).toBeVisible({timeout:15000})
 await expect(page.getByLabel('PIN do proprietário',{exact:true})).toHaveCount(0)
 await page.getByRole('link',{name:'Voltar ao Gestor',exact:true}).click()
 await expect(page).toHaveURL(/\/gestao/)
 await page.goto('/painel-de-controle')
 await expect(page.getByLabel('PIN do proprietário',{exact:true})).toBeVisible()
 await page.getByLabel('PIN do proprietário',{exact:true}).fill('8264')
 await page.getByRole('button',{name:'Abrir painel',exact:true}).click()
 await expect(page.getByRole('heading',{name:'Visão do proprietário',exact:true})).toBeVisible()
 await page.getByRole('button',{name:'Abrir menu lateral',exact:true}).click()
 await page.getByRole('button',{name:'Bloquear painel',exact:true}).click()
 await expect(page.getByLabel('PIN do proprietário',{exact:true})).toBeVisible()
})
