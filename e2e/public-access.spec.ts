import {test,expect} from '@playwright/test'
test('owner route requires application login and never exposes the health dashboard anonymously',async({page})=>{
 await page.goto('/painel-de-controle?area=health')
 await expect(page).toHaveURL(/\/login/)
 await expect(page.getByRole('button',{name:/Entrar no sistema/i})).toBeVisible()
 await expect(page.locator('input[type="password"]')).toHaveAttribute('autocomplete','current-password')
 await expect(page.getByRole('heading',{name:'Saúde e conversão',exact:true})).toHaveCount(0)
 await expect(page.getByText('Log in to Vercel',{exact:true})).toHaveCount(0)
})
