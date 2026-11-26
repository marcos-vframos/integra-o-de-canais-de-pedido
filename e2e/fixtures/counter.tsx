// Browser-only test harness. No authentication bypass or database writes.
import React,{useState} from 'react'
import {createRoot} from 'react-dom/client'
import {LandingProvider} from '../../src/context/LandingContentContext'
import {TabPedido} from '../../src/components/TabPedido'
import {CustomizeModal} from '../../src/components/CustomizeModal'
import {GENERATED_CATALOG} from '../../src/lib/generatedCatalogImages'
import {seedMenu,seedStock} from '../../src/lib/seeds'
import type {CartLine,CounterDelivery} from '../../src/types/loyolas'
import '../../src/main.css'
const menu=seedMenu().map(i=>({...i,id:i.code,recipe:GENERATED_CATALOG[i.code]?.recipe.split('|').map(s=>{const [ingredientId,qty]=s.split(':');return {ingredientId,qty:Number(qty)}})||i.recipe})),stock=seedStock().map(i=>({...i,id:i.code}))
function Harness(){const [cart,setCart]=useState<CartLine[]>([{cartLineId:'test-line',itemId:'c-americano',qty:1,removed:[],added:[]}]),[delivery,setDelivery]=useState<CounterDelivery>({deliveryType:'retirada',customerName:'',customerPhone:'',customerAddress:''}),[payment,setPayment]=useState<'Dinheiro'|'Pix'|'Cartão'>('Dinheiro'),[discount,setDiscount]=useState(0),[fee,setFee]=useState(0),[done,setDone]=useState(false),[custom,setCustom]=useState(false)
return <LandingProvider><TabPedido orders={[]} onDeleteOrder={async()=>{}} onOrderUpdated={()=>{}} onPrintOrderTicket={()=>{}} delivery={delivery} onDeliveryChange={setDelivery} menu={menu} stock={stock} cart={cart} ticketCounter={1} payment={payment} setPayment={setPayment} orderDiscount={discount} setOrderDiscount={setDiscount} orderDeliveryFee={fee} setOrderDeliveryFee={setFee} onAddToCart={()=>{}} onOpenCustomize={()=>setCustom(true)} onOpenEditCartLine={()=>setCustom(true)} onChangeCartQty={(id,d)=>setCart(c=>c.map(l=>l.cartLineId===id?{...l,qty:Math.max(1,l.qty+d)}:l))} onRemoveCartLine={id=>setCart(c=>c.filter(l=>l.cartLineId!==id))} onFinalizeOrder={()=>setDone(true)} onPrintCartDraft={()=>{}} menuById={id=>menu.find(i=>i.id===id)} resolveStockItem={id=>stock.find(i=>i.id===id||i.code===id)}/>{done&&<p role="status">Harness finalizado sem envio</p>}{custom&&<CustomizeModal item={menu.find(i=>i.code==='c-americano')!} menu={menu} stock={stock} qty={1} removed={{}} added={{}} isEditing={false} breadChoice="hamburguer" setBreadChoice={()=>{}} onClose={()=>setCustom(false)} onConfirm={()=>setCustom(false)} setQty={()=>{}} setRemoved={()=>{}} setAdded={()=>{}} resolveStockItem={id=>stock.find(i=>i.id===id||i.code===id)}/>}</LandingProvider>}
createRoot(document.getElementById('root')!).render(<Harness/> )
