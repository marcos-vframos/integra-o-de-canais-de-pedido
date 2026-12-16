import {OrderLineSummary} from '@/components/OrderLineSummary'
import OrderCategoryIcon from './OrderCategoryIcon'
import {CheckoutSteps,CheckoutNext} from './CheckoutSteps'
import {matchesProductSearch,productQuickCode} from '@/lib/productSearch'
import TabPedidosOnline from './TabPedidosOnline'
import CounterCustomerLookup from './CounterCustomerLookup'
import CounterDeliveryAddress from './CounterDeliveryAddress'
import {OrderSequence} from './OrderSequence'
import type {OrderRecord,CounterDelivery} from '@/types/loyolas'
import MenuSubcategoryTabs from '@/components/MenuSubcategoryTabs'
import { currentMenuSubcategory, matchesMenuSubcategory } from '@/lib/menuSubcategories'
import React, { useEffect,useState } from 'react'
import { Search, X, Pencil, Minus, Plus, Trash2, Printer, ChevronDown } from 'lucide-react'
import type { MenuItem, InventoryItem, CartLine } from '@/types/loyolas'
import { CATEGORIES, PAYMENTS, fmtBRL, padTicket } from '@/lib/seeds'
import { lineUnitTotal, breadName, breadSurcharge, hasBread, extraUnitPrice } from '@/lib/orderCustomization'

interface TabPedidoProps {
  expandedProductId?:string
  productCustomizer?:React.ReactNode
  onCloseProduct?:()=>void
  isSubmitting?:boolean
  delivery:CounterDelivery
  onDeliveryChange:(value:CounterDelivery)=>void
  orders:OrderRecord[]
  onDeleteOrder:(orderId:string)=>Promise<void>
  onOrderUpdated:(order:OrderRecord)=>void
  onPrintOrderTicket:(order:OrderRecord)=>void
  menu: MenuItem[]
  stock: InventoryItem[]
  cart: CartLine[]
  ticketCounter: number
  isOffline?: boolean
  pendingQueueCount?: number
  payment: 'Dinheiro' | 'Pix' | 'Cartão'
  setPayment: (p: 'Dinheiro' | 'Pix' | 'Cartão') => void
  orderDiscount: number
  setOrderDiscount: (val: number) => void
  orderDeliveryFee: number
  setOrderDeliveryFee: (val: number) => void
  onAddToCart: (item: MenuItem) => void
  onOpenCustomize: (item: MenuItem) => void
  onOpenEditCartLine: (line: CartLine) => void
  onChangeCartQty: (cartLineId: string, delta: number) => void
  onRemoveCartLine: (cartLineId: string) => void
  onFinalizeOrder: () => void
  onPrintCartDraft: () => void
  menuById: (id: string) => MenuItem | undefined
  resolveStockItem: (idOrCode: string) => InventoryItem | undefined
}

export const TabPedido: React.FC<TabPedidoProps> = ({
  expandedProductId,productCustomizer,onCloseProduct,
  isSubmitting=false,orders,onOrderUpdated,onDeleteOrder,onPrintOrderTicket,delivery,onDeliveryChange,
  menu,
  cart,
  ticketCounter,
  isOffline = false,
  pendingQueueCount = 0,
  payment,
  setPayment,
  orderDiscount,
  setOrderDiscount,
  orderDeliveryFee,
  setOrderDeliveryFee,
  onAddToCart,
  onOpenCustomize,
  onOpenEditCartLine,
  onChangeCartQty,
  onRemoveCartLine,
  onFinalizeOrder,
  onPrintCartDraft,
  menuById,
  resolveStockItem,
}) => {
  const [dispatchTarget,setDispatchTarget]=useState<{order:OrderRecord;key:number}|null>(null)
  const [searchOpen, setSearchOpen] = useState(true)
  const [checkoutStep,setCheckoutStep]=useState(0)
  const [stepError,setStepError]=useState('')
  useEffect(()=>{if(!cart.length)setCheckoutStep(0)},[cart.length])
  const [comandaOpen,setComandaOpen]=useState(()=>!window.matchMedia('(max-width: 639px)').matches)
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedSubcategory, setSelectedSubcategory] = useState('')

  const orderCategories = CATEGORIES.filter((c) => c !== 'Complementos')
  const [categoryFilter, setCategoryFilter] = useState<string>(orderCategories[0] || 'Carnes')

  const normalizeText = (text: string) =>
    (text || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()

  const normalizedQuery = normalizeText(searchQuery.trim())

  const visibleMenu = menu
    .filter((m) => m.active)
    .filter((m) => (normalizedQuery ? true : m.category === categoryFilter && matchesMenuSubcategory(m, currentMenuSubcategory(categoryFilter, selectedSubcategory))))
    .filter((m) => matchesProductSearch(m,searchQuery))

  const subtotal = cart.reduce((sum, line) => {
    const item = menuById(line.itemId)
    return sum + (item ? lineUnitTotal(item, line, resolveStockItem, menu) * line.qty : 0)
  }, 0)

  const effectiveDiscount = Math.min(orderDiscount, subtotal)
  const finalTotal = Math.max(0, subtotal - effectiveDiscount + orderDeliveryFee)

  return (
    <div className="sc-grid-2 sc-counter-layout">
      {/* Coluna Esquerda: Novo Pedido */}
      <div className="sc-card sc-counter-catalog">
        <div className="sc-title-row">
          <h2 className="sc-title" style={{ marginBottom: 0, paddingBottom: 0 }}>
            Novo pedido (Balcão)
          </h2>
          <button
            className={`sc-icon-btn ${searchOpen ? 'active' : ''}`}
            onClick={() => {
              setSearchOpen((v) => !v)
              if (searchOpen) setSearchQuery('')
            }}
            aria-label="Buscar item"
          >
            <Search size={15} />
          </button>
        </div>

        {searchOpen && (
          <div className="sc-search-bar">
            <Search size={14} className="sc-search-icon" />
            <input
              className="sc-search-input"
              autoFocus
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Nome, código ou tag: xis, bacon, frango…"
            />
            {searchQuery && (
              <button
                className="sc-search-clear"
                onClick={() => setSearchQuery('')}
                aria-label="Limpar"
              >
                <X size={13} />
              </button>
            )}
          </div>
        )}

        <div className="sc-category-strip" aria-label="Categorias do cardápio">
          {orderCategories.map((c) => (
            <button
              key={c}
              type="button"
              className={`sc-category-tile ${categoryFilter === c ? 'active' : ''}`}
              aria-pressed={categoryFilter===c}
              onClick={() => {
                setCategoryFilter(c)
                setSelectedSubcategory('')
                if (searchQuery) setSearchQuery('')
              }}
            >
              <OrderCategoryIcon category={c}/><span>{c}</span>
            </button>
          ))}
        </div>

        {!normalizedQuery && <MenuSubcategoryTabs category={categoryFilter} selected={selectedSubcategory} onSelect={setSelectedSubcategory} />}

        {visibleMenu.length === 0 ? (
          <p className="sc-empty">Nenhum item encontrado.</p>
        ) : (
          <div className="sc-product-accordion" style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%, 135px),1fr))",gap:6,alignItems:"start"}}>
            {visibleMenu.map((item) => (
              <div key={item.id} className="sc-product-entry" style={{minWidth:0}}>
              <button
                type="button"
                className="sc-product-summary" style={{display:"grid",gridTemplateColumns:"1fr auto",gap:4,padding:8,minHeight:48,alignItems:"center",textAlign:"left",width:"100%"}}
                aria-expanded={expandedProductId===item.id}
                aria-controls={expandedProductId===item.id?'product-options-'+item.id:undefined}
                onClick={() => {if(expandedProductId===item.id)onCloseProduct?.();else if(item.category==='Complementos')onAddToCart(item);else onOpenCustomize(item)}}
              >
                <span className="font-mono text-sky-300">#{productQuickCode(item)}</span>
                <span className="sc-product-name" style={{gridColumn:"1 / -1",whiteSpace:"normal",overflowWrap:"anywhere",fontSize:12,gridRow:2}}>{item.name}</span>
                <span className="sc-product-amount sc-tabular" style={{fontSize:11,gridColumn:1,gridRow:3}}>{fmtBRL(item.price)}</span>
                <ChevronDown size={16} aria-hidden="true" className={expandedProductId===item.id?'rotate-180':''}/>
              </button>
              {expandedProductId===item.id&&<div id={'product-options-'+item.id} className="sc-product-options">{productCustomizer}</div>}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Coluna Direita: Comanda */}
      <div className="sc-counter-side flex min-w-0 flex-col gap-3 [&>.sc-card]:mb-0"><button type="button" className="sc-counter-review sm:hidden fixed bottom-3 left-3 right-3 z-40 min-h-12 rounded-xl bg-blue-700 text-white font-bold shadow-xl" onClick={()=>setComandaOpen(true)}>Revisar pedido · {cart.reduce((n,line)=>n+line.qty,0)} itens · {fmtBRL(finalTotal)}</button><div data-checkout-shell className={comandaOpen?'sc-card max-sm:fixed max-sm:inset-0 max-sm:z-[100] max-sm:overflow-y-auto max-sm:rounded-none max-sm:pb-6':'sc-card'}>
        <div className="flex justify-between items-center gap-2"><h2 className="sc-title flex flex-wrap items-baseline gap-x-2">Comanda{!isOffline && <span className="sc-ticket-badge" aria-label={`Próxima comanda ${padTicket(ticketCounter)}`}>{padTicket(ticketCounter)}</span>}</h2><button type="button" className="sc-icon-btn opacity-60 hover:opacity-100" aria-label={comandaOpen?'Recolher comanda':'Abrir comanda'} onClick={()=>setComandaOpen(v=>!v)}>{comandaOpen?<X size={14}/>:<Plus size={14}/>}</button></div><div hidden={!comandaOpen}>
        <CheckoutSteps compact paymentLabel="Pagamento e desconto" step={checkoutStep} onBack={()=>{setStepError('');setCheckoutStep(v=>Math.max(0,v-1))}}/>
        {stepError&&<p role="alert" className="my-2 text-sm text-amber-300">{stepError}</p>}
        <div hidden={checkoutStep!==0}>
        {isOffline ? (
          <div className="mb-2 p-2 rounded-lg bg-amber-500/10 border border-amber-500/25 text-xs text-amber-200/90">
            <div className="font-semibold text-amber-300 flex items-center gap-1.5">
              <span>● Modo offline ativo</span>
              {pendingQueueCount > 0 && (
                <span className="text-[11px] opacity-80">({pendingQueueCount} na fila)</span>
              )}
            </div>
            <div className="text-[11px] mt-0.5 text-amber-300/80">
              Próxima comanda provisória:{' '}
              <span className="font-mono font-bold text-amber-300">
                ##{String(ticketCounter).padStart(4, '0')} (pendente)
              </span>
              . A comanda definitiva será gerada ao sincronizar com a internet.
            </div>
          </div>
        ) : null}

        {cart.map((l) => {
            const item = menuById(l.itemId)
            if (!item) return null

            return (
              <div className="sc-cart-line" key={l.cartLineId}>
                <div className="sc-cart-line-name">
                  {item.name}{l.beverageFlavor ? ' — '+l.beverageFlavor : ''}
                  {(() => {
                    const unitTotal = lineUnitTotal(item, l, resolveStockItem, menu)
                    return (
                      <div className="sc-cart-line-price sc-tabular">
                        {fmtBRL(unitTotal)} un.{' '}
                        {unitTotal > item.price && (
                          <span className="text-[10px] text-zinc-400 font-normal">
                            ({fmtBRL(item.price)} base)
                          </span>
                        )}
                      </div>
                    )
                  })()}
                  {hasBread(item, resolveStockItem) && (
                    <div className="text-[11px] text-zinc-300">Pão: {breadName(l.breadChoice || 'hamburguer')}{breadSurcharge(item, l, resolveStockItem) > 0 ? ` (+ ${fmtBRL(breadSurcharge(item, l, resolveStockItem))} por lanche)` : ''}</div>
                  )}
                  {l.notes && <p className="whitespace-pre-wrap break-words text-xs text-zinc-300">Observações: {l.notes}</p>}
                  {(l.removed?.length > 0 ||
                    l.added?.length > 0 ||
                    (l.gourmetFreeChoice && l.gourmetFreeChoice !== 'none')) && (
                    <div className="sc-cart-tags">
                      {l.gourmetFreeChoice && l.gourmetFreeChoice !== 'none' && (
                        <div className="text-[10px] text-amber-300 font-bold">
                          ★ Cortesia:{' '}
                          {l.gourmetFreeChoice === 'catupiry'
                            ? 'Catupiry (Grátis)'
                            : 'Cheddar (Grátis)'}
                        </div>
                      )}
                      {l.removed?.length > 0 && (
                        <div className="sc-cart-tag-removed">
                          sem: {l.removed.map((id) => resolveStockItem(id)?.name || id).join(', ')}
                        </div>
                      )}
                      {l.added?.length > 0 && (
                        <div className="sc-cart-tag-added">
                          +{' '}
                          {l.added
                            .map(
                              (a) =>
                                `${resolveStockItem(a.ingredientId)?.name || a.ingredientId} x${a.qty} (+ ${fmtBRL(extraUnitPrice(a.ingredientId, resolveStockItem, menu) * a.qty)}/un.)`,
                            )
                            .join(', ')}
                        </div>
                      )}
                    </div>
                  )}
                </div>
                <div className="sc-qty-ctrl">
                  <button
                    className="sc-round-btn"
                    onClick={() => onOpenEditCartLine(l)}
                    aria-label="Editar"
                  >
                    <Pencil size={12} />
                  </button>
                  <button
                    className="sc-round-btn"
                    onClick={() => onChangeCartQty(l.cartLineId, -1)}
                    aria-label="Diminuir"
                  >
                    <Minus size={13} />
                  </button>
                  <span className="sc-tabular">{l.qty}</span>
                  <button
                    className="sc-round-btn"
                    onClick={() => onChangeCartQty(l.cartLineId, 1)}
                    aria-label="Aumentar"
                  >
                    <Plus size={13} />
                  </button>
                  <button
                    className="sc-round-btn danger"
                    onClick={() => onRemoveCartLine(l.cartLineId)}
                    aria-label="Remover"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            )
          })}

        </div>
        <div hidden={checkoutStep!==2}>
        {cart.length > 0 && (
          <div className="mt-3 pt-3 border-t border-[var(--line)] space-y-2">
            <div className="flex items-center justify-between text-xs text-[var(--muted)]">
              <span>Subtotal</span>
              <span className="sc-tabular font-semibold text-[var(--silver)]">
                {fmtBRL(subtotal)}
              </span>
            </div>

            {/* Ajustes: Desconto e Taxa de Entrega */}
            <div className="grid grid-cols-2 gap-2 pt-1">
              <div>
                <label className="block text-[11px] text-[var(--muted)] font-medium mb-1">
                  Desconto (R$)
                </label>
                <div className="relative">
                  <input
                    type="number"
                    min="0"
                    max={subtotal}
                    step="0.5"
                    className="sc-input text-xs py-1.5 px-2 h-8"
                    placeholder="0,00"
                    value={orderDiscount === 0 ? '' : orderDiscount}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value)
                      if (isNaN(val) || val <= 0) {
                        setOrderDiscount(0)
                      } else {
                        const clamped = Math.min(val, subtotal)
                        setOrderDiscount(clamped)
                      }
                    }}
                  />
                  {orderDiscount > 0 && (
                    <button
                      type="button"
                      onClick={() => setOrderDiscount(0)}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[var(--muted)] hover:text-[var(--red)] p-0.5"
                      aria-label="Limpar desconto"
                    >
                      <X size={12} />
                    </button>
                  )}
                </div>
                {orderDiscount > subtotal && subtotal > 0 && (
                  <span className="text-[10px] text-red-400">Máx: {fmtBRL(subtotal)}</span>
                )}
              </div>

              <div>
                <label className="block text-[11px] text-[var(--muted)] font-medium mb-1">
                  Taxa entrega (R$)
                </label>
                <div className="relative">
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    className="sc-input text-xs py-1.5 px-2 h-8"
                    placeholder="0,00"
                    value={orderDeliveryFee === 0 ? '' : orderDeliveryFee}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value)
                      if (isNaN(val) || val <= 0) {
                        setOrderDeliveryFee(0)
                      } else {
                        setOrderDeliveryFee(val)
                      }
                    }}
                  />
                  {orderDeliveryFee > 0 && (
                    <button
                      type="button"
                      onClick={() => setOrderDeliveryFee(0)}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[var(--muted)] hover:text-[var(--red)] p-0.5"
                      aria-label="Limpar taxa"
                    >
                      <X size={12} />
                    </button>
                  )}
                </div>
              </div>
            </div>

            {effectiveDiscount > 0 && (
              <div className="flex items-center justify-between text-xs text-emerald-400">
                <span>Desconto aplicado</span>
                <span className="sc-tabular">- {fmtBRL(effectiveDiscount)}</span>
              </div>
            )}
            {orderDeliveryFee > 0 && (
              <div className="flex items-center justify-between text-xs text-amber-400">
                <span>Taxa de entrega</span>
                <span className="sc-tabular">+ {fmtBRL(orderDeliveryFee)}</span>
              </div>
            )}
          </div>
        )}

        </div>
        <section hidden={checkoutStep!==1} aria-label="Entrega ou retirada do pedido" className="rounded-xl border border-[var(--line)] p-3 my-3 space-y-3">
          <h3 className="text-sm font-bold">Entrega ou retirada</h3>
          <div className="grid grid-cols-2 gap-2">{([['retirada','Retirada no balcão'],['entrega','Entrega']] as const).map(([type,label])=><button type="button" key={type} className={'sc-pay-btn '+(delivery.deliveryType===type?'active':'')} aria-pressed={delivery.deliveryType===type} onClick={()=>{onDeliveryChange({...delivery,deliveryType:type});if(type==='retirada')setOrderDeliveryFee(0)}}>{label}</button>)}</div>
          {delivery.deliveryType==='entrega'&&<div className="space-y-3">
            <CounterCustomerLookup delivery={delivery} onChange={onDeliveryChange}/>
            <CounterDeliveryAddress delivery={delivery} onChange={onDeliveryChange} onFeeChange={setOrderDeliveryFee}/>
            <p className="text-[11px] text-[var(--muted)]">A taxa é calculada pelo endereço. Os dados acompanham a comanda e o despacho ao motoboy.</p>
          </div>}
        </section>
        {checkoutStep!==0 && (
        <div className="sc-cart-total">
          <span className="sc-cart-total-label">Total</span>
          <span className="sc-cart-total-val sc-tabular">{fmtBRL(finalTotal)}</span>
        </div>
        )}

        <div hidden={checkoutStep!==2}><div className="sc-pay-row">
          {PAYMENTS.map((p) => (
            <button
              key={p}
              className={`sc-pay-btn ${payment === p ? 'active' : ''}`}
              onClick={() => setPayment(p)}
            >
              {p}
            </button>
          ))}
        </div>

        {payment==='Dinheiro'&&<section className="my-3 space-y-2"><label className="block text-sm">Troco para quanto? <span className="text-xs text-[var(--muted)]">Opcional · deixe vazio para valor exato</span><input aria-label="Troco para quanto no balcão" type="number" min={finalTotal} step="0.01" inputMode="decimal" className="sc-input mt-2 w-full" placeholder="Ex.: 50,00" value={delivery.changeFor||''} onChange={e=>onDeliveryChange({...delivery,changeFor:e.target.value})}/></label>{delivery.changeFor&&<p role="status" className="text-sm">{Number(delivery.changeFor)>=finalTotal?'Devolver: '+fmtBRL(Number(delivery.changeFor)-finalTotal):'O valor recebido deve ser igual ou maior que o total.'}</p>}</section>}
        </div>
        <section hidden={checkoutStep!==3} aria-label="Revisão final da comanda" className="my-3 space-y-2 rounded-xl border border-white/15 p-3 text-sm"><h3 className="font-bold">Confira antes de finalizar</h3>{cart.map(line=><OrderLineSummary key={line.cartLineId} line={line} name={menuById(line.itemId)?.name||'Item'} ingredientName={id=>resolveStockItem(id)?.name||id.replace(/^ing-/,'').replace(/-/g,' ')}/>)}<p>{delivery.deliveryType==='entrega'?`${delivery.customerName} · ${delivery.customerPhone}`:'Retirada no balcão'}</p>{delivery.deliveryType==='entrega'&&<p>{delivery.customerAddress}, Nº {delivery.customerHouseNumber} · {delivery.customerReference}</p>}<p>Pagamento: {payment}{payment==='Dinheiro'&&delivery.changeFor?` · Receber ${fmtBRL(Number(delivery.changeFor))} · Devolver ${fmtBRL(Math.max(0,Number(delivery.changeFor)-finalTotal))}`:''}</p><p>Subtotal {fmtBRL(subtotal)} · Desconto {fmtBRL(effectiveDiscount)} · Entrega {fmtBRL(orderDeliveryFee)}</p></section>
        {checkoutStep===1&&delivery.deliveryType==='entrega'&&delivery.deliveryAddressStatus!=='ready'&&<p role="status" className="mb-2 text-sm text-amber-300">{delivery.deliveryAddressStatus==='error'?'Endereço ou taxa pendente. Confira a mensagem no endereço e selecione a sugestão correta.':'Aguardando endereço, número e cálculo da taxa de entrega.'}</p>}
        <div className={`sticky bottom-0 bg-[var(--surface)] py-2 ${checkoutStep===0 ? 'grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-center gap-3' : ''}`}>
        {checkoutStep===0 && <div className="min-w-0"><span className="sc-cart-total-label block">Total</span><span className="sc-cart-total-val sc-tabular block break-words">{fmtBRL(finalTotal)}</span></div>}
        {checkoutStep<3?<CheckoutNext disabled={!cart.length||isSubmitting} onClick={()=>{setStepError('');if(checkoutStep===2&&payment==='Dinheiro'&&delivery.changeFor&&(!Number.isFinite(Number(delivery.changeFor))||Number(delivery.changeFor)<finalTotal)){setStepError('Confira o valor recebido para calcular o troco.');return}if(checkoutStep===1&&delivery.deliveryType==='entrega'&&(delivery.customerName.trim().length<2||delivery.customerPhone.replace(/\D/g,'').length<10||!delivery.customerHouseNumber?.trim()||delivery.deliveryAddressStatus!=='ready')){setStepError('Complete nome, telefone, endereço e número; aguarde a taxa.');return}setCheckoutStep(v=>v+1)}}/>:<button type="button" className="sc-btn-primary" disabled={cart.length === 0||isSubmitting} onClick={onFinalizeOrder}>
          {isSubmitting?'Registrando pedido…':isOffline ? 'Finalizar pedido (salvar na fila offline)' : 'Confirmar e finalizar pedido'}
        </button>}
        </div>
        {checkoutStep===3&&<button
          className="sc-btn-secondary"
          disabled={cart.length === 0}
          onClick={onPrintCartDraft}
        >
          <Printer size={14} /> Imprimir comanda
        </button>}
      </div></div><OrderSequence onDelete={onDeleteOrder} orders={orders} onUpdated={onOrderUpdated} onPrint={onPrintOrderTicket} onDispatch={order=>setDispatchTarget({order,key:Date.now()})}/>{dispatchTarget&&<TabPedidosOnline key={dispatchTarget.key} orders={orders} dispatchOrder={dispatchTarget.order} onPrintOrderTicket={onPrintOrderTicket} onOrderUpdated={order=>{if(order)onOrderUpdated(order)}}/>}</div>
    </div>
  )
}


