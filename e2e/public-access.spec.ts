import {test,expect} from '@playwright/test'
test('owner data is protected and login stays inside the application',async({page})=>{
 await page.goto('/painel-de-controle?area=health')
 await expect(page.getByRole('link',{name:'Entrar no painel',exact:true})).toBeVisible()
 await expect(page.getByText('Entre com a conta proprietária',{exact:true})).toBeVisible()
 await page.getByRole('link',{name:'Entrar no painel',exact:true}).click()
 await expect(page).toHaveURL(/\/login/)
 await expect(page.getByRole('button',{name:/Entrar no sistema/i})).toBeVisible()
 await expect(page.locator('input[type="password"]')).toHaveAttribute('type','password')
})
