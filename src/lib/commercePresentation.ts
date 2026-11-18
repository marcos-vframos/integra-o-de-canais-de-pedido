/** Public copy and purchase-state rules shared by landing and store. */
export function editorialText(value: string) {
  return value.replace(/black\s+fraiday/gi, 'Black Friday').replace(/incomparavel/gi, 'incomparável')
}
export function evidenceCopy(value: string, fallback: string) {
  return /avaliações oficiais|avaliações verificadas|mais pedido|atendimento 5 estrelas|eleit[oa]|melhor hamburgueria|máxima comprovada|classificação.*5[,.]0|nota máxima|100% positivo|oficial verificado/i.test(value) ? fallback : editorialText(value)
}
export function accentForeground(hex: string) {
  const raw = hex.replace('#', '')
  const normalized = raw.length === 3 ? [...raw].map(c => c+c).join('') : raw
  if (!/^[a-f0-9]{6}$/i.test(normalized)) return '#ffffff'
  const [r,g,b] = [0,2,4].map(i => { const c = parseInt(normalized.slice(i,i+2),16)/255; return c <= .04045 ? c/12.92 : ((c+.055)/1.055)**2.4 })
  const luminance = .2126*r+.7152*g+.0722*b
  return (luminance+.05)/.05 >= 1.05/(luminance+.05) ? '#000000' : '#ffffff'
}
export function deliveryQuoteReady(deliveryType: string, confirmed: boolean, route: unknown, pending: string, busy: boolean) {
  return deliveryType !== 'entrega' || (confirmed && !!route && !pending && !busy)
}
export function recipeCaption(item: {name:string;category:string;recipe?:{ingredientId:string}[]}, stock:{id:string;code?:string;name:string}[], fallback:string) {
  if (item.category === 'Bebidas' || item.category === 'Combos') return fallback
  const names = [...new Set((item.recipe || []).map(line => stock.find(s => s.id === line.ingredientId || s.code === line.ingredientId || s.name === line.ingredientId)?.name).filter(Boolean))]
  return names.length ? names.join(', ') + '.' : fallback
}
