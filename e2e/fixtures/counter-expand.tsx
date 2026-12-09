// Isolated interaction harness: original customization, no checkout or external writes.
import React,{useState} from 'react'
import {createRoot} from 'react-dom/client'
import {BrowserRouter} from 'react-router-dom'
import {LandingProvider} from '../../src/context/LandingContentContext'
import {TabPedido} from '../../src/components/TabPedido'
import {CustomizeModal} from '../../src/components/CustomizeModal'
import ManagementTabs from '../../src/components/ManagementTabs'
import {ShoppingCart,Inbox,Menu} from 'lucide-react'
import {seedMenu,seedStock} from '../../src/lib/seeds'
import type {MenuItem,CounterDelivery} from '../../src/types/loyolas'
import '../../src/main.css'
const menu=seedMenu().map(i=>({...i,id:i.code})),stock=seedStock().map(i=>({...i,id:i.code}))
function Harness(){
 const [item,setItem]=useState<MenuItem|null>(null),[qty,setQty]=useState(1),[removed,setRemoved]=useState<Record<string,boolean>>({}),[added,setAdded]=useState<Record<string,number>>({}),[notes,setNotes]=useState(''),[bread,setBread]=useState<'hamburguer'|'frances'>('hamburguer'),[tab,setTab]=useState('pedido'),[accepted,setAccepted]=useState('')
 const [delivery,setDelivery]=useState<CounterDelivery>({deliveryType:'retirada',customerName:'',customerPhone:'',customerAddress:''})
 const custom=<CustomizeModal presentation="inline" item={item} stock={stock} menu={menu} qty={qty} setQty={setQty} removed={removed} setRemoved={setRemoved} added={added} setAdded={setAdded} notes={notes} setNotes={setNotes} isEditing={false} breadChoice={bread} setBreadChoice={setBread} onClose={()=>setItem(null)} onConfirm={()=>{setAccepted(item?.name+' · '+qty+' · '+notes);setItem(null)}} resolveStockItem={id=>stock.find(i=>i.id===id||i.code===id)}/>
 return <BrowserRouter><LandingProvider><main className="sc-root"><header className="sc-header"><div className="sc-brand-row"><div className="sc-brand-name"><button id="management-menu-toggle" className="sc-management-trigger" aria-label="Abrir menu lateral" onClick={()=>window.dispatchEvent(new Event('loyola:open-management'))}><Menu/></button><span>Loyola’s Lanches</span></div><div className="sc-header-statuses"><button className="sc-status">Online</button><button className="sc-status">Aberto</button></div></div></header><ManagementTabs tabs={[{id:'pedido',label:'Pedido (Balcão)',icon:ShoppingCart},{id:'online',label:'Pedidos Online',icon:Inbox}]} currentTab={tab} onSelect={setTab}/><TabPedido expandedProductId={item?.id} productCustomizer={custom} onCloseProduct={()=>setItem(null)} orders={[]} onDeleteOrder={async()=>{}} onOrderUpdated={()=>{}} onPrintOrderTicket={()=>{}} delivery={delivery} onDeliveryChange={setDelivery} menu={menu} stock={stock} cart={[]} ticketCounter={1} payment="Dinheiro" setPayment={()=>{}} orderDiscount={0} setOrderDiscount={()=>{}} orderDeliveryFee={0} setOrderDeliveryFee={()=>{}} onAddToCart={()=>{}} onOpenCustomize={i=>{setItem(i);setQty(1);setRemoved({});setAdded({});setNotes('')}} onOpenEditCartLine={()=>{}} onChangeCartQty={()=>{}} onRemoveCartLine={()=>{}} onFinalizeOrder={()=>{}} onPrintCartDraft={()=>{}} menuById={id=>menu.find(i=>i.id===id)} resolveStockItem={id=>stock.find(i=>i.id===id||i.code===id)}/><p role="status">{accepted}</p></main></LandingProvider></BrowserRouter>
}
createRoot(document.getElementById('root')!).render(<Harness/> )
