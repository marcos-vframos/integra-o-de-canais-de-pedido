import React from 'react'
import { isBeverage, hasDrinkFlavor, drinkFlavors, drinkUnitCount } from '@/lib/beverages'
import { Minus, Plus, X, ShoppingBag } from 'lucide-react'
import type { MenuItem, InventoryItem } from '@/types/loyolas'
import { fmtBRL } from '@/lib/seeds'
import { BREAD_FRANCES_SURCHARGE, breadKind, breadName, hasBread, lineUnitTotal, extraUnitPrice, availableIngredientExtras, type BreadChoice } from '@/lib/orderCustomization'
import { FoodLayerImage } from '@/components/FoodLayerImage'
import { IngredientImage } from '@/components/IngredientImage'

import { OrderSheet } from '@/components/OrderSheet'
import ProductImage from '@/components/ProductImage'
import { productFallbackImage } from '@/lib/productPresentation'
import SandwichPreview from '@/components/SandwichPreview'
import { sandwichPreviewLayers } from '@/lib/sandwichPreview'

function CompactStrip({ children, className, label }: {children: React.ReactNode; className: string; label: string}) {
  const ref=React.useRef<HTMLDivElement>(null)
  const [edges,setEdges]=React.useState({left:false,right:false})
  React.useEffect(()=>{
    const el=ref.current
    if(!el)return
    const update=()=>setEdges({left:el.scrollLeft>2,right:el.scrollLeft+el.clientWidth<el.scrollWidth-2})
    const observer=new ResizeObserver(update)
    observer.observe(el)
    for(const child of Array.from(el.children))observer.observe(child)
    el.addEventListener('scroll',update,{passive:true});update()
    return ()=>{observer.disconnect();el.removeEventListener('scroll',update)}
  },[children])
  const move=(direction:number)=>ref.current?.scrollBy({left:direction*Math.max(80,ref.current.clientWidth*.8),behavior:'smooth'})
  return <div className="sc-compact-strip"><div className={className} ref={ref} role="region" aria-label={label} tabIndex={0}>{children}</div>{(edges.left||edges.right)&&<div className="sc-strip-nav"><button type="button" disabled={!edges.left} aria-label={'Anterior: '+label} onClick={()=>move(-1)}>‹</button><button type="button" disabled={!edges.right} aria-label={'Próximo: '+label} onClick={()=>move(1)}>›</button></div>}</div>
}
function CompactProductDialog({children,onClose,itemName,storefront=false}: {children:React.ReactNode;onClose:()=>void;itemName:string;storefront?:boolean}) {
  const ref=React.useRef<HTMLDialogElement>(null)
  React.useEffect(()=>{
    const el=ref.current
    if(!el)return
    const old=document.body.style.overflow
    document.body.style.overflow='hidden'
    el.showModal()
    return ()=>{el.close();document.body.style.overflow=old}
  },[])
  return <dialog ref={ref} className={"sc-counter-customizer-dialog"+(storefront?" sc-storefront-customizer":"")} aria-label={'Personalizar '+itemName} onCancel={e=>{e.preventDefault();onClose()}} onClick={e=>{if(e.target===e.currentTarget)onClose()}}>{children}</dialog>
}
function CustomizeFrame({ sheet, inline, item, children, footer, preview, headerQuantity, onClose, summary, sideLayout }: { sheet: boolean; inline: boolean; item: MenuItem; children: React.ReactNode; footer: React.ReactNode; preview?:React.ReactNode; headerQuantity?:React.ReactNode; onClose: () => void; summary:React.ReactNode; sideLayout:boolean }) {
  if (sheet && !sideLayout) return <OrderSheet key={item.id} title={item.name} price={fmtBRL(item.price)} image={<ProductImage item={item} fallback={productFallbackImage(item)} presentation="cover" />} preview={preview} footer={footer} onClose={onClose}>{children}{summary}</OrderSheet>
  if (inline || (sheet && sideLayout)) return <CompactProductDialog storefront={sheet} itemName={item.name} onClose={onClose}><div className="sc-inline-customize sc-interactive-customize"><div className="sc-modal"><div className="sc-modal-header"><div className="sc-compact-product-heading"><div className="sc-compact-product-thumbnail"><ProductImage item={item} fallback={productFallbackImage(item)} presentation="cover"/></div><div><div className="sc-modal-title">{item.name}</div><div className="sc-modal-price sc-tabular">{fmtBRL(item.price)}</div></div></div><div className="sc-compact-header-actions">{headerQuantity}<button type="button" className="sc-icon-btn" onClick={onClose} aria-label="Fechar"><X size={14}/></button></div></div><div className={sideLayout ? "sc-compact-workspace sc-compact-split" : "sc-compact-workspace"}><div className="sc-compact-product-body"><div className="sc-compact-config">{preview}{children}</div><div className="sc-compact-summary">{summary}</div></div><div className="sc-interactive-footer">{footer}</div></div></div></div></CompactProductDialog>
  return <div className={inline ? 'sc-inline-customize' : 'sc-modal-backdrop'} onClick={inline ? undefined : onClose}><div className="sc-modal" onClick={e => e.stopPropagation()}><div className="sc-modal-header"><div><div className="sc-modal-title">{item.name}</div><div className="sc-modal-price sc-tabular">{fmtBRL(item.price)}</div></div><button type="button" className="sc-icon-btn" onClick={onClose} aria-label="Fechar"><X size={14} /></button></div><div className="mb-4 h-36 w-full overflow-hidden rounded-xl bg-black/20"><ProductImage item={item} fallback={productFallbackImage(item)} presentation="cover"/></div>{children}{summary}{footer}</div></div>
}

interface CustomizeModalProps {
  presentation?: 'modal' | 'sheet' | 'inline'
  notes?: string
  setNotes?: (value: string) => void
  beverageFlavors?: Record<string,number>
  setBeverageFlavors?: (flavors: Record<string,number>) => void
  item: MenuItem | null
  stock: InventoryItem[]
  menu: MenuItem[]
  qty: number
  removed: Record<string, boolean>
  added: Record<string, number>
  isEditing: boolean
  breadChoice: BreadChoice
  setBreadChoice: (choice: BreadChoice) => void
  onClose: () => void
  onConfirm: () => void
  setQty: React.Dispatch<React.SetStateAction<number>>
  setRemoved: React.Dispatch<React.SetStateAction<Record<string, boolean>>>
  setAdded: React.Dispatch<React.SetStateAction<Record<string, number>>>
  resolveStockItem: (idOrCode: string) => InventoryItem | undefined
  gourmetFreeChoice?: 'catupiry' | 'cheddar' | 'none'
  setGourmetFreeChoice?: (choice: 'catupiry' | 'cheddar' | 'none') => void
  catupiryExtraPrice?: number
  cheddarExtraPrice?: number
}

export const CustomizeModal: React.FC<CustomizeModalProps> = ({
  item,
  presentation = 'modal',
  notes = '',
  setNotes,
  beverageFlavors = {},
  setBeverageFlavors,
  menu,
  qty,
  removed,
  added,
  isEditing,
  breadChoice,
  setBreadChoice,
  onClose,
  onConfirm,
  setQty,
  setRemoved,
  setAdded,
  resolveStockItem: resolveOriginalStockItem,
  gourmetFreeChoice = 'none',
  setGourmetFreeChoice,
  catupiryExtraPrice = 4,
  cheddarExtraPrice = 3,
}) => {
  if (!item) return null

  // Keep stock identity and pricing intact; simplify the displayed ingredient name.
  const resolveStockItem = (id: string) => {
    const stock = resolveOriginalStockItem(id)
    if (!stock) return undefined
    const name = stock.name.replace(/\s*\(carne bovina\)/gi, '').trim()
    return name === stock.name ? stock : { ...stock, name }
  }

  const beverage = isBeverage(item)
  const soda = hasDrinkFlavor(item)
  const isGourmet = item.category === 'Gourmet'
  const showBreadSelector = !beverage && hasBread(item, resolveStockItem)
  const extras = Object.entries(beverage ? {} : added)
    .filter(([ingredientId, amount]) => Number(amount) > 0 && !breadKind(ingredientId, resolveStockItem))
    .map(([ingredientId, amount]) => ({ ingredientId, qty: Number(amount) }))
  const extrasTotal = extras.reduce((sum, a) => sum + extraUnitPrice(a.ingredientId, resolveStockItem, menu) * a.qty, 0)
  const recipeKeys = new Set((item.recipe || []).map(r => resolveStockItem(r.ingredientId)?.code || resolveStockItem(r.ingredientId)?.id || r.ingredientId))
  const otherExtras = !beverage && showBreadSelector ? availableIngredientExtras(menu, resolveStockItem).filter(ingredient => ((presentation==='inline' || presentation==='sheet') && item.category!=='Combos' || !recipeKeys.has(ingredient.code || ingredient.id))) : []
  const currentUnitTotal = beverage ? Number(item.price) : lineUnitTotal(item, { added: extras, breadChoice }, resolveStockItem, menu)

  const sheet = presentation === 'sheet'
  const interactive = (presentation === 'inline' || presentation === 'sheet') && showBreadSelector && item.category !== 'Combos'
  const includedLayers = interactive ? sandwichPreviewLayers(item,{}, {},resolveStockItem) : []
  const activeLayers = interactive ? sandwichPreviewLayers(item,removed,added,resolveStockItem,gourmetFreeChoice) : []
  const interactivePreview = interactive ? <section className="sc-exploded-selector" aria-label="Ingredientes inclusos"><p>Toque no ingrediente para removê-lo da montagem. Toque novamente para restaurar.</p><CompactStrip className="sc-exploded-stack" label="Ingredientes inclusos"><div className="sc-exploded-bread"><FoodLayerImage code={breadChoice==='frances'?'ing-pao-frances':'ing-pao'} name={breadName(breadChoice)}/><span>Pão</span></div>{includedLayers.map(layer=><button type="button" key={layer.code} className={'sc-exploded-layer'+(removed[layer.code]?' is-removed':'')} aria-pressed={!removed[layer.code]} aria-label={(removed[layer.code]?'Restaurar ':'Remover ')+layer.name} onClick={()=>setRemoved(prev=>({...prev,[layer.code]:!prev[layer.code]}))}><IngredientImage code={layer.code} name={layer.name} premium/><span>{layer.name}{removed[layer.code]?' · Removido':''}{Number(added[layer.code])>0?' +'+added[layer.code]+' extra(s)':''}</span></button>)}{activeLayers.filter(layer=>!includedLayers.some(x=>x.code===layer.code)).map(layer=><div key={layer.code} className="sc-exploded-layer sc-exploded-added"><IngredientImage code={layer.code} name={layer.name} premium/><span>{layer.name} +{layer.qty}</span></div>)}<div className="sc-exploded-bread"><FoodLayerImage code={breadChoice==='frances'?'bread-french-base':'bread-base'} name="Base do pão"/><span>Pão</span></div></CompactStrip></section>:undefined
  const total = currentUnitTotal * (soda && setBeverageFlavors ? drinkUnitCount(beverageFlavors) : qty)
  const quantityControl = (
          <div className="sc-qty-ctrl">
            <button type="button" aria-label="Diminuir quantidade" disabled={qty <= 1} className="sc-round-btn" onClick={() => setQty((q) => Math.max(1, q - 1))}>
              <Minus size={13} />
            </button>
            <span className="sc-tabular font-bold px-2">{qty}</span>
            <button type="button" aria-label="Aumentar quantidade" className="sc-round-btn" onClick={() => setQty((q) => q + 1)}>
              <Plus size={13} />
            </button>
          </div>
  )
  const confirmButton = <button type="button" className={sheet && !interactive ? 'order-sheet-confirm' : 'sc-btn-primary'} disabled={soda && !!setBeverageFlavors && !drinkUnitCount(beverageFlavors)} onClick={onConfirm}>
    {sheet && <ShoppingBag size={17} aria-hidden="true" />}
    {isEditing ? 'Salvar alterações' : sheet ? 'Adicionar ao carrinho' : 'Adicionar ao pedido'}
  </button>
  const footer = sheet && !interactive ? <>
    <div className="order-sheet-total" aria-live="polite"><span>Total</span><strong className="sc-tabular">{fmtBRL(total)}</strong></div>
    {!soda && <div className="order-sheet-quantity"><span className="sr-only">Quantidade</span>{quantityControl}</div>}
    {confirmButton}
  </> : <div className="sc-form-actions">{confirmButton}<button type="button" className="sc-btn-ghost" onClick={onClose}>Cancelar</button></div>

  const summary = <>
        {setNotes && <div className="sc-field product-notes">
          <label htmlFor="product-notes" className="sc-label">Observações sobre este produto</label>
          <textarea id="product-notes" value={notes} maxLength={500} rows={3} onChange={event => setNotes(event.target.value)} placeholder="Ex.: cortar ao meio ou deixar bem passado." className="mt-2 w-full resize-y rounded-xl border border-[var(--line)] bg-transparent p-3 text-sm text-white placeholder:text-zinc-500" />
          <p className="mt-1 text-right text-[11px] text-zinc-400">{notes.length}/500</p>
        </div>}

        <div className="customize-price-breakdown rounded-xl border border-[var(--line)] bg-[#121217] p-3 space-y-1" aria-live="polite">
          <div className="flex justify-between text-xs text-zinc-300"><span>{beverage ? 'Preço da bebida' : 'Preço do produto'}</span><span>{fmtBRL(item.price)}</span></div>
          {!beverage && <div className="flex justify-between text-xs text-zinc-300"><span>Outros adicionais por unidade</span><span>+ {fmtBRL(extrasTotal)}</span></div>}
          {extras.map(a => <div key={a.ingredientId} className="flex justify-between text-[11px] text-zinc-400">
            <span>{resolveStockItem(a.ingredientId)?.name || a.ingredientId} × {a.qty}</span>
            <span>+ {fmtBRL(extraUnitPrice(a.ingredientId, resolveStockItem, menu) * a.qty)}</span>
          </div>)}
          {(!sheet || interactive) && <div className="flex justify-between border-t border-zinc-700 pt-2 text-sm font-bold text-white"><span>Total</span><span>{fmtBRL(total)}</span></div>}
        </div>

  </>

  return (
    <CustomizeFrame summary={summary} sideLayout={interactive} sheet={sheet} inline={presentation==='inline'} item={item} footer={footer} onClose={onClose} headerQuantity={!soda && (presentation==='inline' || interactive)?<div className="sc-compact-header-quantity" role="group" aria-label="Quantidade"><span>Qtd.</span>{quantityControl}</div>:undefined} preview={interactivePreview ?? (showBreadSelector&&item.category!=='Combos'?<SandwichPreview bread={breadChoice} layers={sandwichPreviewLayers(item,removed,added,resolveStockItem,gourmetFreeChoice)}/>:undefined)}>
        {!soda && !sheet && presentation!=='inline' && <>
        <div className="sc-field">
          <label className="sc-label">Quantidade</label>
          {quantityControl}
        </div>

        </>}
        {soda && setBeverageFlavors && <fieldset className="sc-field">
          <legend className="sc-label">Escolha os sabores</legend>
          <p className="mb-3 text-xs text-zinc-400">Defina a quantidade de cada sabor. Cada unidade é cobrada pelo valor integral.</p>
          <div className="grid grid-cols-1 gap-2">
          {drinkFlavors(item).map(flavor => <div key={flavor} className="flex items-center justify-between gap-2 rounded-lg border border-zinc-700 p-3 text-sm text-white">
            <label className="min-w-0 flex-1 font-medium leading-snug" htmlFor={'qty-'+flavor}>{flavor}</label>
            <div className="flex shrink-0 items-center gap-1">
            <button type="button" aria-label={'Diminuir '+flavor} disabled={!beverageFlavors[flavor]} className="sc-round-btn" onClick={()=>setBeverageFlavors({...beverageFlavors,[flavor]:Math.max(0,(beverageFlavors[flavor]||0)-1)})}><Minus size={13}/></button>
            <input id={'qty-'+flavor} type="number" min="0" max="30" step="1" value={beverageFlavors[flavor]||0} onChange={e=>setBeverageFlavors({...beverageFlavors,[flavor]:Math.min(30,Math.max(0,Math.floor(Number(e.target.value)||0)))})} className="w-12 rounded bg-zinc-900 p-1 text-center" />
            <button type="button" aria-label={'Aumentar '+flavor} disabled={(beverageFlavors[flavor]||0)>=30} className="sc-round-btn" onClick={()=>setBeverageFlavors({...beverageFlavors,[flavor]:(beverageFlavors[flavor]||0)+1})}><Plus size={13}/></button>
            </div>
          </div>)}
          </div>
          <p className="mt-2 text-xs text-zinc-300">{drinkUnitCount(beverageFlavors)} unidade(s) selecionada(s)</p>
          <ul className="mt-2 space-y-1 text-sm text-zinc-200" aria-live="polite">{Object.entries(beverageFlavors).filter(([,count])=>count>0).map(([flavor,count])=><li key={flavor}>{count} × {item.name} — {flavor} <span className="float-right">{fmtBRL(item.price*count)}</span></li>)}</ul>
        </fieldset>}
        {showBreadSelector && (
          <fieldset className="sc-field customize-bread rounded-xl border border-[var(--line)] bg-[#151518] p-3">
            <legend className="px-1 text-xs font-bold uppercase tracking-wide text-white">Escolha o pão</legend>
            <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Tipo de pão">
              {(['hamburguer', 'frances'] as const).map(choice => (
                <button
                  key={choice}
                  type="button"
                  role="radio"
                  aria-label={breadName(choice) + (choice === 'frances' ? ' + ' + fmtBRL(BREAD_FRANCES_SURCHARGE) + ' por lanche' : '')}
                  aria-checked={breadChoice === choice}
                  onClick={() => setBreadChoice(choice)}
                  className={`order-bread-option rounded-lg border px-3 py-3 text-xs font-bold transition-colors ${breadChoice === choice
                    ? 'border-[var(--red)] bg-[rgba(225,6,0,0.15)] text-white'
                    : 'border-zinc-700 bg-[#1a1a1f] text-zinc-300 hover:border-zinc-400'}`}
                >
                  {sheet && !interactive && <FoodLayerImage code={choice === 'frances' ? 'ing-pao-frances' : 'ing-pao'} name={breadName(choice)} />}<span className="order-bread-copy">{breadChoice === choice ? '✓ ' : ''}{breadName(choice)}
                  {choice === 'frances' && <span className="mt-1 block text-[10px] font-semibold text-zinc-300">
                    + {fmtBRL(BREAD_FRANCES_SURCHARGE)} por lanche
                  </span>}</span>
                </button>
              ))}
            </div>
            <p className="mt-2 text-[11px] text-zinc-400">Escolha um pão por lanche.</p>
          </fieldset>
        )}

        {/* EXCEÇÃO GOURMET: Catupiry ou Cheddar grátis */}
        {isGourmet && (
          <div className="sc-field p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-white space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-amber-300 uppercase tracking-wider flex items-center gap-1.5">
                ★ Exceção Gourmet — Cortesia da Casa
              </span>
              <span className="text-[11px] px-2 py-0.5 rounded bg-amber-500/20 text-amber-200 font-semibold">
                1 Grátis
              </span>
            </div>
            <p className="text-[11.5px] text-[#C4C4C4] leading-relaxed">
              Itens da linha <b>Gourmet</b> ganham <b>Catupiry</b> ou <b>Cheddar</b> gratuitamente.
              Se desejar ambos, o primeiro sai grátis e o segundo é cobrado pelo valor padrão
              cadastrado.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  if (setGourmetFreeChoice) {
                    setGourmetFreeChoice('none')
                  }
                }}
                className={`py-2 px-3 rounded-lg border text-xs font-semibold transition-all cursor-pointer text-center ${
                  gourmetFreeChoice === 'none'
                    ? 'bg-zinc-800 border-amber-400 text-amber-300 font-bold shadow-sm'
                    : 'bg-[#18181b] border-zinc-700 text-zinc-400 hover:text-white'
                }`}
              >
                Nenhum grátis
              </button>

              <button
                type="button"
                onClick={() => {
                  if (setGourmetFreeChoice) {
                    setGourmetFreeChoice('catupiry')
                  }
                }}
                className={`py-2 px-3 rounded-lg border text-xs font-semibold transition-all cursor-pointer flex flex-col items-center justify-center ${
                  gourmetFreeChoice === 'catupiry'
                    ? 'bg-amber-500/20 border-amber-400 text-amber-300 font-bold shadow-sm'
                    : 'bg-[#18181b] border-zinc-700 text-zinc-300 hover:text-white'
                }`}
              >
                <span>Catupiry</span>
                <span className="text-[10px] text-emerald-400 font-bold">GRÁTIS</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (setGourmetFreeChoice) {
                    setGourmetFreeChoice('cheddar')
                  }
                }}
                className={`py-2 px-3 rounded-lg border text-xs font-semibold transition-all cursor-pointer flex flex-col items-center justify-center ${
                  gourmetFreeChoice === 'cheddar'
                    ? 'bg-amber-500/20 border-amber-400 text-amber-300 font-bold shadow-sm'
                    : 'bg-[#18181b] border-zinc-700 text-zinc-300 hover:text-white'
                }`}
              >
                <span>Cheddar</span>
                <span className="text-[10px] text-emerald-400 font-bold">GRÁTIS</span>
              </button>
            </div>

            {/* Opção de levar ambos */}
            <div className="pt-2 border-t border-amber-500/20 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
              <span className="text-xs text-[#C4C4C4]">
                Deseja <b>Catupiry E Cheddar</b> juntos?
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    // Ambos com catupiry grátis e cheddar cobrado
                    if (setGourmetFreeChoice) setGourmetFreeChoice('catupiry')
                    const cheddarItem = resolveStockItem('ing-cheddar')
                    const chKey = cheddarItem?.code || cheddarItem?.id || 'ing-cheddar'
                    setAdded((prev) => ({
                      ...prev,
                      [chKey]: 1,
                    }))
                  }}
                  className="px-2.5 py-1 rounded bg-[#18181b] hover:bg-zinc-800 border border-zinc-700 text-[11px] text-amber-200 transition-colors"
                >
                  Ambos (+ {fmtBRL(cheddarExtraPrice)} Cheddar)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    // Ambos com cheddar grátis e catupiry cobrado
                    if (setGourmetFreeChoice) setGourmetFreeChoice('cheddar')
                    const catupiryItem = resolveStockItem('ing-catupiry')
                    const catKey = catupiryItem?.code || catupiryItem?.id || 'ing-catupiry'
                    setAdded((prev) => ({
                      ...prev,
                      [catKey]: 1,
                    }))
                  }}
                  className="px-2.5 py-1 rounded bg-[#18181b] hover:bg-zinc-800 border border-zinc-700 text-[11px] text-amber-200 transition-colors"
                >
                  Ambos (+ {fmtBRL(catupiryExtraPrice)} Catupiry)
                </button>
              </div>
            </div>
          </div>
        )}

        {!interactive && !beverage && item.recipe && item.recipe.length > 0 && (
          <div className="sc-field">
            <label className="sc-label">
              {sheet ? 'Ingredientes' : 'Ingredientes inclusos — desmarque para remover ou use o seletor para adicionar extra'}
            </label>
            <div className="sc-recipe-list">
              {(() => {
                // O pão tem seletor exclusivo acima; não deve aparecer como adicional de quantidade.
                const sortedRecipe = item.recipe.filter(r => !breadKind(r.ingredientId, resolveStockItem))

                return sortedRecipe.map((r) => {
                  const si = resolveStockItem(r.ingredientId)
                  const ingKey = si?.code || si?.id || r.ingredientId
                  const checked = !removed[ingKey]
                  const extraCount = Number(added[ingKey]) || 0
                  const extraPrice = extraUnitPrice(ingKey, resolveStockItem, menu)
                  const unitProduct = /^ing-(refri|agua|suco)/.test(si?.code || ingKey)

                  return (
                    <React.Fragment key={ingKey}>
                      <div className="order-ingredient-row flex items-center justify-between gap-2 py-1 border-b border-[var(--line)]/40 last:border-b-0">
                        <label className="sc-check-row flex-1 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) =>
                              setRemoved((prev) => ({
                                ...prev,
                                [ingKey]: !e.target.checked,
                              }))
                            }
                          />
                          <IngredientImage premium={sheet} code={si?.code || ingKey} name={si?.name || r.ingredientId} />
                          <span className="flex min-w-0 flex-col">
                            <span className={checked ? 'text-[var(--silver)]' : 'line-through text-[var(--muted)]'}>
                              {si ? si.name : r.ingredientId}{Number(r.qty) > 1 ? ` (${r.qty} unidades inclusas)` : ''}
                            </span>
                            {(unitProduct || extraPrice > 0) && <span className="text-[10px] text-zinc-400">{unitProduct ? 'Incluído no combo. Para outra unidade, peça a bebida no cardápio.' : `Extra: ${fmtBRL(extraPrice)} por porção`}</span>}
                          </span>
                        </label>

                        {!unitProduct && extraPrice > 0 && <div className="flex items-center gap-2 shrink-0 select-none">
                          <button
                            type="button"
                            className="w-7 h-7 rounded-full bg-[#18181b] border border-[var(--line)] text-white hover:border-[var(--red)] active:scale-95 flex items-center justify-center transition-all disabled:opacity-40"
                            disabled={extraCount <= 0}
                            onClick={() =>
                              setAdded((prev) => {
                                const current = Number(prev[ingKey]) || 0
                                if (current <= 1) {
                                  const next = { ...prev }
                                  delete next[ingKey]
                                  return next
                                }
                                return { ...prev, [ingKey]: current - 1 }
                              })
                            }
                            title={`Reduzir porção de ${si ? si.name : r.ingredientId}`}
                            aria-label={`Reduzir porção de ${si ? si.name : r.ingredientId}`}
                          >
                            <Minus size={12} strokeWidth={2.5} />
                          </button>
                          <span className="sc-tabular font-bold text-[14px] text-white min-w-[14px] text-center">
                            {extraCount}
                          </span>
                          <button
                            type="button"
                            className="w-7 h-7 rounded-full bg-[#18181b] border border-[var(--red)] text-white hover:bg-[var(--red)] hover:text-white active:scale-95 flex items-center justify-center transition-all"
                            disabled={extraCount >= 10}
                            onClick={() =>
                              setAdded((prev) => ({
                                ...prev,
                                [ingKey]: Math.min(10, (Number(prev[ingKey]) || 0) + 1),
                              }))
                            }
                            title={`Adicionar porção extra de ${si ? si.name : r.ingredientId}`}
                            aria-label={`Adicionar porção extra de ${si ? si.name : r.ingredientId}`}
                          >
                            <Plus size={12} strokeWidth={2.5} />
                          </button>
                        </div>}
                      </div>

                      {(ingKey === 'ing-batata-300' || si?.code === 'ing-batata-300') && (
                        <div style={{ paddingLeft: 22 }} className="pt-1">
                          <div className="sc-note" style={{ margin: '4px 0' }}>
                            Cobertura da batata frita:
                          </div>
                          {[
                            ['ing-cheddar', 'Cheddar'],
                            ['ing-bacon', 'Bacon'],
                            ['ing-queijo', 'Mussarela'],
                          ].map(([toppingId, label]) => {
                            const toppingItem = resolveStockItem(toppingId)
                            const topKey = toppingItem?.code || toppingItem?.id || toppingId
                            const topExtra = Number(added[topKey]) || 0
                            if (extraUnitPrice(topKey, resolveStockItem, menu) <= 0) return null
                            return (
                              <div
                                key={topKey}
                                className="flex items-center justify-between gap-2 py-0.5"
                              >
                                <label className="sc-check-row flex-1 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={topExtra > 0}
                                    onChange={(e) =>
                                      setAdded((prev) => ({
                                        ...prev,
                                        [topKey]: e.target.checked ? 1 : 0,
                                      }))
                                    }
                                  />
                                  <IngredientImage premium={sheet} code={toppingItem?.code || topKey} name={label} />
                                  <span>{label}</span>
                                </label>
                                <div className="flex items-center gap-2 shrink-0 select-none">
                                  <button
                                    type="button"
                                    className="w-7 h-7 rounded-full bg-[#18181b] border border-[var(--line)] text-white hover:border-[var(--red)] active:scale-95 flex items-center justify-center transition-all disabled:opacity-40"
                                    disabled={topExtra <= 0}
                                    onClick={() =>
                                      setAdded((prev) => {
                                        const current = Number(prev[topKey]) || 0
                                        if (current <= 1) {
                                          const next = { ...prev }
                                          delete next[topKey]
                                          return next
                                        }
                                        return { ...prev, [topKey]: current - 1 }
                                      })
                                    }
                                    title={`Reduzir porção de ${label}`}
                                    aria-label={`Reduzir porção de ${label}`}
                                  >
                                    <Minus size={12} strokeWidth={2.5} />
                                  </button>
                                  <span className="sc-tabular font-bold text-[14px] text-white min-w-[14px] text-center">
                                    {topExtra}
                                  </span>
                                  <button
                                    type="button"
                                    className="w-7 h-7 rounded-full bg-[#18181b] border border-[var(--red)] text-white hover:bg-[var(--red)] hover:text-white active:scale-95 flex items-center justify-center transition-all"
                                    onClick={() =>
                                      setAdded((prev) => ({
                                        ...prev,
                                        [topKey]: (Number(prev[topKey]) || 0) + 1,
                                      }))
                                    }
                                    title={`Adicionar porção extra de ${label}`}
                                    aria-label={`Adicionar porção extra de ${label}`}
                                  >
                                    <Plus size={12} strokeWidth={2.5} />
                                  </button>
                                </div>
                              </div>
                            )
                          })}
                        </div>
                      )}
                    </React.Fragment>
                  )
                })
              })()}
            </div>
          </div>
        )}

        {otherExtras.length > 0 && <fieldset className="sc-field ingredient-extras">
          <legend className="sc-label">Adicione ao seu lanche</legend>
          <CompactStrip className={interactive ? "sc-interactive-extras" : "space-y-1"} label="Adicionais">
            {otherExtras.map(ingredient => {
              const key = ingredient.code || ingredient.id
              const count = added[key] || 0
              return <div key={key} className="flex items-center gap-3 border-b border-[var(--line)] py-2 last:border-0">
                <IngredientImage premium={sheet || interactive} code={key} name={ingredient.name} />
                <div className="min-w-0 flex-1"><span className="block text-sm">{ingredient.name}</span><span className="text-xs text-zinc-400">+ {fmtBRL(extraUnitPrice(key, resolveStockItem, menu))}</span></div>
                <div className="flex shrink-0 items-center gap-2">
                  <button type="button" className="sc-round-btn" disabled={count <= 0} aria-label={'Reduzir adicional de '+ingredient.name} onClick={() => setAdded(previous => ({...previous,[key]:Math.max(0,(previous[key] || 0)-1)}))}><Minus size={13}/></button>
                  <span className="sc-tabular min-w-4 text-center">{count}</span>
                  <button type="button" className="sc-round-btn" disabled={count >= 10} aria-label={'Adicionar '+ingredient.name+' ao lanche'} onClick={() => setAdded(previous => ({...previous,[key]:Math.min(10,(previous[key] || 0)+1)}))}><Plus size={13}/></button>
                </div>
              </div>
            })}
          </CompactStrip>
        </fieldset>}


    </CustomizeFrame>
  )
}

