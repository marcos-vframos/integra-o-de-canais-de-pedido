import {test,expect} from '@playwright/test'
import {checkout,pointA,pointB} from './addressCheckout'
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
